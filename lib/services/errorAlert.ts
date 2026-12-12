// Erreurs qui bloquent un bénéficiaire : une ligne dans appben_error_events
// (docs/sql/appben_error_events.sql) et un email immédiat à l'équipe.
// Deux sources : le navigateur (POST /api/errors, voir lib/utils/reportError)
// et les routes serveur (reportServerError), qui seules connaissent la cause.
import { after } from "next/server"
import type { SupabaseClient } from "@supabase/supabase-js"
import { getSupabase } from "./supabase"
import { escapeHtml, getResend } from "./email"
import { FROM, REPLY_TO } from "./beneficiaryEmail"
import { checkRateLimit, getClientIp } from "@/lib/utils/rateLimit"
import { hashSessionToken } from "@/lib/utils/sessionToken"

export type ErrorReport = {
  source: "client" | "server"
  where: string
  code: string
  detail?: string
  page?: string
  bookingId?: string
  // Heure du blocage sur le téléphone, quand le rapport part plus tard.
  occurredAt?: string
}

// Au plus un email par (personne, endroit, code) sur cette fenêtre, et un
// plafond global : /api/errors est public. Toutes les occurrences restent en base.
const EMAIL_DEDUP_MINUTES = 15
const EMAILS_MAX_PER_HOUR = 30
const EVENTS_MAX_PER_IP_PER_HOUR = 60
// Un seul téléphone (ou un script) ne doit pas épuiser le plafond global.
const EMAILS_MAX_PER_IP_PER_HOUR = 5

// Le compteur en base laisse tout passer quand il est en panne, c'est-à-dire
// justement quand les erreurs pleuvent : un second compteur, en mémoire (propre
// à chaque instance du serveur), tient les mêmes plafonds.
const local = new Map<string, { count: number; until: number }>()

export function resetLocalLimits(): void {
  local.clear()
}

async function allow(supabase: SupabaseClient, id: string, action: string, max: number, minutes: number): Promise<boolean> {
  const now = Date.now()
  if (local.size > 1000) local.clear()
  const key = `${action}|${id}`
  const seen = local.get(key)
  const entry = seen && seen.until > now ? seen : { count: 0, until: now + minutes * 60_000 }
  entry.count += 1
  local.set(key, entry)
  if (entry.count > max) return false
  return checkRateLimit(supabase, id, action, max, minutes)
}

export function clean(value: unknown, max = 300): string {
  return typeof value === "string" ? value.replace(/[\r\n\t]+/g, " ").slice(0, max) : ""
}

export function describeError(error: unknown): string {
  if (typeof error === "string") return error
  const e = error as { message?: unknown; code?: unknown } | null
  if (e && typeof e.message === "string") return e.code ? `${e.message} (${e.code})` : e.message
  try {
    return JSON.stringify(error) ?? String(error)
  } catch {
    return String(error)
  }
}

function sessionToken(req: Request): string | null {
  const bearer = req.headers.get("authorization")?.replace("Bearer ", "")
  if (bearer) return bearer
  const match = (req.headers.get("cookie") ?? "").match(/(?:^|;\s*)vb_session=([^;]+)/)
  return match ? decodeURIComponent(match[1]) : null
}

async function identify(supabase: SupabaseClient, req: Request) {
  const token = sessionToken(req)
  if (!token) return { codeId: null, name: "" }
  const { data: session } = await supabase
    .from("activation_sessions")
    .select("activation_code_id")
    .eq("token_hash", hashSessionToken(token))
    .maybeSingle<{ activation_code_id: string }>()
  if (!session) return { codeId: null, name: "" }
  const { data: code } = await supabase
    .from("activation_codes")
    .select("beneficiary_name")
    .eq("id", session.activation_code_id)
    .maybeSingle<{ beneficiary_name: string | null }>()
  return { codeId: session.activation_code_id, name: code?.beneficiary_name ?? "" }
}

// Ne lève jamais : signaler une erreur ne doit pas en créer une autre.
export async function recordError(req: Request, report: ErrorReport): Promise<void> {
  try {
    const supabase = getSupabase()
    const ip = getClientIp(req)
    const userAgent = clean(req.headers.get("user-agent"))
    const where = clean(report.where, 100)
    const code = clean(report.code, 60)
    const detail = clean(report.detail, 500)
    const page = clean(report.page, 200)
    const bookingId = /^[0-9a-f-]{36}$/i.test(report.bookingId ?? "") ? report.bookingId! : null

    let who = { codeId: null as string | null, name: "" }
    try {
      who = await identify(supabase, req)
    } catch (error) {
      console.error("ERROR ALERT IDENTIFY ERROR:", error)
    }

    // /api/errors est public : au-delà du plafond, ni ligne ni email. Les
    // pannes vues par le serveur ne sont pas concernées.
    const fromClient = report.source === "client"
    if (fromClient && !(await allow(supabase, `apperr:${ip}`, "app_error_event", EVENTS_MAX_PER_IP_PER_HOUR, 60))) return

    const eventId = crypto.randomUUID()
    const { error } = await supabase.from("appben_error_events").insert({
      id: eventId,
      source: report.source,
      location: where,
      code,
      detail,
      page,
      booking_id: bookingId,
      activation_code_id: who.codeId,
      user_agent: userAgent,
      occurred_at: report.occurredAt ?? new Date().toISOString(),
    })
    // Table absente ou base en panne : l'email part quand même.
    if (error) console.error("ERROR EVENT INSERT ERROR:", error)

    // Le navigateur voit "SERVER_ERROR" pour une panne que le serveur vient
    // déjà d'annoncer avec sa cause : pas de second email.
    const person = who.codeId ?? ip
    const serverKey = `apperr-srv:${person}`
    if (report.source === "client" && code === "SERVER_ERROR") {
      if (!(await allow(supabase, serverKey, "app_error_server", 1, 2))) return
    }

    if (!(await allow(supabase, `apperr:${person}:${where}:${code}`, "app_error_alert", 1, EMAIL_DEDUP_MINUTES))) return
    if (fromClient && !(await allow(supabase, `apperr:${ip}`, "app_error_alert_ip", EMAILS_MAX_PER_IP_PER_HOUR, 60))) return
    // Un plafond par source : des signalements en masse ne masquent pas les
    // pannes du serveur.
    if (!(await allow(supabase, `apperr:${report.source}`, "app_error_alert_global", EMAILS_MAX_PER_HOUR, 60))) return
    if (!fromClient) await allow(supabase, serverKey, "app_error_server", 1, 2)

    const env = process.env.VERCEL_ENV === "production" ? "" : `·${(process.env.VERCEL_ENV ?? "dev").toUpperCase()}`
    const rows: [string, string][] = [
      ["Où", where],
      ["Erreur", code],
      ["Cause", detail || "inconnue (vue côté téléphone)"],
      ["Bénéficiaire", who.name || "non identifié"],
      ["Réservation", bookingId ? bookingId.slice(0, 8).toUpperCase() : "—"],
      ["Page", page || "—"],
      [
        "Heure (Bogotá)",
        new Date(report.occurredAt ?? Date.now()).toLocaleString("es-CO", {
          timeZone: "America/Bogota",
          dateStyle: "short",
          timeStyle: "medium",
        }),
      ],
      ["Appareil", userAgent || "—"],
      ["ID", eventId.slice(0, 8)],
    ]

    const html = `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;max-width:560px">
      <h2 style="margin:0 0 12px;color:#B00020">Un bénéficiaire est bloqué</h2>
      <table cellpadding="0" cellspacing="0" style="font-size:13px;border-collapse:collapse">${rows
        .map(
          ([label, value]) =>
            `<tr><td style="padding:4px 12px 4px 0;color:#6B6B6B;vertical-align:top">${escapeHtml(label)}</td><td style="padding:4px 0;word-break:break-word">${escapeHtml(value)}</td></tr>`
        )
        .join("")}</table></div>`

    const { error: sendError } = await getResend().emails.send({
      from: FROM,
      to: process.env.ERROR_ALERT_EMAIL || REPLY_TO,
      subject: `[APPBEN${env}] Blocage — ${where} — ${code}`,
      html,
      text: rows.map(([label, value]) => `${label}: ${value}`).join("\n"),
    })
    if (sendError) console.error("ERROR ALERT EMAIL ERROR:", sendError)
  } catch (error) {
    console.error("ERROR ALERT ERROR:", error)
  }
}

// À la place de console.error juste avant une réponse SERVER_ERROR. L'envoi a
// lieu après la réponse : le bénéficiaire n'attend pas.
export function reportServerError(req: Request, where: string, error: unknown): void {
  console.error(`${where}:`, error)
  try {
    // C'est le seul email envoyé pour cette panne (celui du téléphone est
    // retenu) : la réservation et la route y figurent. Les jetons des liens
    // reçus par email sont masqués.
    const path = new URL(req.url).pathname
    const page = path.replace(/^\/api\/(guardian|companion|opinion)\/[^/]+/, "/api/$1/…")
    const bookingId = path.match(/^\/api\/booking\/([0-9a-f-]{36})/i)?.[1]
    after(() => recordError(req, { source: "server", where, code: "SERVER_ERROR", detail: describeError(error), page, bookingId }))
  } catch {
    // Hors d'une requête Next (tests) : la ligne de log ci-dessus suffit.
  }
}
