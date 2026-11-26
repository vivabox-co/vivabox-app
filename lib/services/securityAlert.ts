import type { SupabaseClient } from "@supabase/supabase-js"
import { escapeHtml, getResend } from "./email"
import { FROM, REPLY_TO } from "./beneficiaryEmail"
import { checkRateLimit, getClientIp } from "@/lib/utils/rateLimit"

// Alertes de sécurité (pièges "honeytoken") : un événement qu'aucun usage
// légitime ne peut produire — faux code d'activation tenté, faux endpoint
// d'admin appelé, secret interne invalide — enregistre une ligne dans
// appben_security_events (voir docs/sql/appben_security_events.sql) et prévient l'équipe par
// email.

export type SecurityAlertType = "honey_code" | "honey_route" | "bad_internal_secret"

type AlertDetails = {
  // Ce qui a été touché : code tenté, chemin appelé... Contenu contrôlé par
  // l'attaquant : toujours tronqué et échappé avant tout affichage.
  target?: string
  // Informations libres (nom de route, méthode...), mêmes précautions.
  note?: string
}

// Un scanner peut taper le même piège des centaines de fois : au plus un email
// par (type, IP) sur cette fenêtre. Toutes les occurrences restent loggées
// dans appben_security_events, seul l'email est dédoublonné.
const EMAIL_DEDUP_WINDOW_MINUTES = 15

const EVENT_LOG_MAX_PER_HOUR = 50

const MAX_FIELD_LENGTH = 200

function clean(value: string | null | undefined): string {
  return (value ?? "").replace(/[\r\n\t]+/g, " ").slice(0, MAX_FIELD_LENGTH)
}

// Best-effort, comme sendWelcomeEmail : ne lève jamais. Un piège qui casserait
// la requête (ou la rendrait distinguable d'un rejet normal) serait pire que
// pas de piège du tout. Attendu par l'appelant plutôt que lancé "en fond" :
// une fonction serverless (Vercel) peut être arrêtée dès la réponse envoyée.
export async function raiseAlert(
  supabase: SupabaseClient,
  req: Request,
  type: SecurityAlertType,
  details: AlertDetails = {}
): Promise<void> {
  try {
    const ip = getClientIp(req)
    const userAgent = clean(req.headers.get("user-agent"))
    const target = clean(details.target)
    const note = clean(details.note)
    const path = clean(new URL(req.url).pathname)

    console.warn(`SECURITY ALERT: type=${type} ip=${ip} path=${path} target=${target}`)

    // Plafond d'écriture : un scanner qui martèle les pièges (milliers de
    // requêtes) ne doit pas gonfler la table ni charger Supabase. Au-delà, il
    // reste le console.warn ci-dessus (logs Vercel).
    const shouldLog = await checkRateLimit(supabase, `event:${type}:${ip}`, "security_event", EVENT_LOG_MAX_PER_HOUR, 60)
    if (shouldLog) {
      const { error: insertError } = await supabase.from("appben_security_events").insert({
        event_type: type,
        ip,
        user_agent: userAgent,
        path,
        method: req.method,
        target,
        note,
      })
      if (insertError) {
        console.error("SECURITY EVENT INSERT ERROR:", insertError)
      }
    }

    const shouldEmail = await checkRateLimit(supabase, `alert:${type}:${ip}`, "security_alert", 1, EMAIL_DEDUP_WINDOW_MINUTES)
    if (!shouldEmail) return

    const to = process.env.SECURITY_ALERT_EMAIL || REPLY_TO
    const rows: [string, string][] = [
      ["Type", type],
      ["IP", ip],
      ["Ruta", `${req.method} ${path}`],
      ...(target ? ([["Objetivo", target]] as [string, string][]) : []),
      ...(note ? ([["Nota", note]] as [string, string][]) : []),
      ["User-Agent", userAgent || "(vide)"],
      ["Hora (Bogotá)", new Date().toLocaleString("es-CO", { timeZone: "America/Bogota" })],
    ]

    const html = `
      <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;max-width:560px">
        <h2 style="margin:0 0 12px;color:#B00020">Alerta de seguridad Vivabox</h2>
        <p style="margin:0 0 16px;font-size:14px;line-height:1.5">
          Se activó un señuelo. Ningún usuario legítimo debería tocarlo.
          Un solo correo cada ${EMAIL_DEDUP_WINDOW_MINUTES} min por tipo e IP — el detalle completo está en la tabla appben_security_events.
        </p>
        <table cellpadding="0" cellspacing="0" style="font-size:13px;border-collapse:collapse">
          ${rows
            .map(
              ([label, value]) =>
                `<tr><td style="padding:4px 12px 4px 0;color:#6B6B6B;vertical-align:top">${escapeHtml(label)}</td><td style="padding:4px 0;font-family:monospace;word-break:break-all">${escapeHtml(value)}</td></tr>`
            )
            .join("")}
        </table>
      </div>
    `
    const text = ["Alerta de seguridad Vivabox", "", ...rows.map(([label, value]) => `${label}: ${value}`)].join("\n")

    const { error: sendError } = await getResend().emails.send({
      from: FROM,
      to,
      subject: `[ALERTA] Señuelo activado: ${type}`,
      html,
      text,
    })
    if (sendError) {
      console.error("SECURITY ALERT EMAIL ERROR:", sendError)
    }
  } catch (error) {
    console.error("SECURITY ALERT ERROR:", error)
  }
}
