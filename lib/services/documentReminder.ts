import type { SupabaseClient } from "@supabase/supabase-js"
import type { GuestDetails } from "@/lib/constants/bookingFields"
import { firstName, type Content } from "./beneficiaryEmail"
import { sendContentEmail } from "./guardianEmail"
import { loadExperiencesForBookings } from "./experienceCatalog"
import { companionLinkUrl } from "./companionLink"
import { formatDateEs } from "@/lib/utils/formatDateEs"
import { APP_URL } from "@/lib/constants/site"

// Rappel J-1 : la veille d'une réservation confirmée, on prévient le
// bénéficiaire si un document manque (accompagnant) ou semble à vérifier. Jamais
// bloquant : l'activité a lieu quoi qu'il arrive, le lieu complète sur place.

export type DocumentIssue = "owner_verify" | "companion_missing" | "companion_verify"

export function documentIssues(details: GuestDetails | null | undefined): DocumentIssue[] {
  if (!details) return []
  const issues: DocumentIssue[] = []
  if (details.document?.verify) issues.push("owner_verify")
  // `companion` n'est présent que si la section était demandée (activité à 2+).
  if (details.companion) {
    if (!details.companion?.document) issues.push("companion_missing")
    else if (details.companion.document.verify) issues.push("companion_verify")
  }
  return issues
}

export function buildDocumentReminderContent(
  issues: DocumentIssue[],
  experienceTitle: string,
  date: string,
  trackingUrl: string,
  companionUrl: string | null = null,
): Content {
  const paragraphs = [`Mañana vives "${experienceTitle}". Un último detalle para que el check-in sea rápido:`]
  if (issues.includes("companion_missing")) {
    paragraphs.push(
      "Aún no tenemos el documento de tu acompañante. No es obligatorio, pero si lo agregas ahora evitan filas y esperas al llegar.",
    )
  }
  if (issues.includes("companion_verify")) {
    paragraphs.push("El número de documento de tu acompañante parece tener un error. Revísalo para evitar demoras.")
  }
  if (issues.includes("owner_verify")) {
    paragraphs.push("El número de tu documento parece tener un error. Revísalo para evitar demoras.")
  }
  const wantsLink = companionUrl && (issues.includes("companion_missing") || issues.includes("companion_verify"))
  paragraphs.push(
    wantsLink
      ? "Reenvía el botón de abajo a tu acompañante: en un minuto deja su documento ahí. Si no alcanza, no te preocupes: la actividad se realiza igual y el lugar lo completa al llegar."
      : "Responde este correo con el nombre, tipo y número de documento y lo actualizamos. Si no alcanzas, no te preocupes: la actividad se realiza igual y el lugar lo completa contigo al llegar.",
  )
  return {
    subject: `Mañana: ${experienceTitle} — agiliza tu check-in`,
    title: "Agiliza tu check-in de mañana",
    paragraphs,
    rows: [
      ["Experiencia", experienceTitle],
      ["Fecha", formatDateEs(date)],
    ],
    cta: wantsLink
      ? { label: "Completar documento", url: companionUrl }
      : { label: "Ver detalles", url: trackingUrl },
  }
}

type Row = {
  id: string
  activation_code_id: string
  experience_code: string
  requested_date: string
  guest_details: GuestDetails | null
}

// Date de demain à Bogotá (YYYY-MM-DD).
export function tomorrowBogota(now = new Date()): string {
  const today = now.toLocaleDateString("en-CA", { timeZone: "America/Bogota" })
  const d = new Date(`${today}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

export async function sendDocumentReminders(supabase: SupabaseClient): Promise<number> {
  const { data: bookings, error } = await supabase
    .from("bookings")
    .select("id, activation_code_id, experience_code, requested_date, guest_details")
    .eq("status", "confirmed")
    .eq("requested_date", tomorrowBogota())
    .not("guest_details", "is", null)
    .returns<Row[]>()
  if (error || !bookings?.length) {
    if (error) console.error("DOC REMINDER QUERY ERROR:", error)
    return 0
  }

  const due = bookings
    .map((b) => ({ b, issues: documentIssues(b.guest_details) }))
    .filter((x) => x.issues.length > 0)
  if (!due.length) return 0

  const { data: codes } = await supabase
    .from("activation_codes")
    .select("id, beneficiary_name, beneficiary_email")
    .in("id", [...new Set(due.map((x) => x.b.activation_code_id))])
    .returns<{ id: string; beneficiary_name: string | null; beneficiary_email: string | null }[]>()
  const codeById = new Map((codes ?? []).map((c) => [c.id, c]))

  let titles = new Map<string, string>()
  try {
    titles = new Map((await loadExperiencesForBookings()).map((e) => [e.id, e.title]))
  } catch (snapshotError) {
    console.error("DOC REMINDER EXPERIENCE SNAPSHOT ERROR:", snapshotError)
  }

  let sent = 0
  for (const { b, issues } of due) {
    const code = codeById.get(b.activation_code_id)
    if (!code?.beneficiary_email) continue
    const first = firstName(code.beneficiary_name || "")
    const ok = await sendContentEmail({
      to: code.beneficiary_email,
      greeting: first ? `Hola ${first},` : "Hola,",
      content: buildDocumentReminderContent(
        issues,
        titles.get(b.experience_code) ?? b.experience_code,
        b.requested_date,
        `${APP_URL}/reservar/seguimiento/${b.id}`,
        companionLinkUrl(b.id),
      ),
      idempotencyKey: `doc-reminder-${b.id}`,
      logLabel: "DOC REMINDER EMAIL",
    })
    if (ok) sent++
  }
  return sent
}
