import type { SupabaseClient } from "@supabase/supabase-js"
import { escapeHtml, getResend } from "./email"
import { FROM, REPLY_TO } from "./beneficiaryEmail"

// Alerte INTERNE (à l'équipe, pas au bénéficiaire) quand un avis demande une
// réaction : note de 1 ou 2, ou case « Quiero que me escriban » cochée.
// Best-effort : un échec est loggé et ne doit jamais faire échouer l'avis.
// Destinataire : REVIEW_ALERT_EMAIL, sinon contact@ (même schéma que
// SECURITY_ALERT_EMAIL dans securityAlert.ts).

export type ReviewAlertReason = "low_rating" | "wants_contact"

type Params = {
  supabase: SupabaseClient
  bookingId: string
  activationCodeId: string
  experienceCode: string
  reason: ReviewAlertReason
  rating?: number | null
  reasons?: string[] | null
  comment?: string | null
}

export async function sendReviewAlertEmail(p: Params): Promise<boolean> {
  try {
    const { data: code } = await p.supabase
      .from("activation_codes")
      .select("beneficiary_name, beneficiary_email, is_test")
      .eq("id", p.activationCodeId)
      .maybeSingle<{ beneficiary_name: string | null; beneficiary_email: string | null; is_test: boolean }>()

    const to = process.env.REVIEW_ALERT_EMAIL || REPLY_TO
    const subject =
      (code?.is_test ? "PRUEBA · " : "") +
      (p.reason === "wants_contact"
        ? "Opinión: el beneficiario pide que lo contacten"
        : `Opinión baja (${p.rating ?? "?"}/5)`)

    const lines: [string, string][] = [
      ["Reserva", p.bookingId],
      ["Experiencia", p.experienceCode],
      ["Beneficiario", code?.beneficiary_name || "—"],
      ["Email", code?.beneficiary_email || "—"],
      ["Nota", p.rating != null ? `${p.rating}/5` : "—"],
      ["Motivos", p.reasons?.length ? p.reasons.join(", ") : "—"],
      ["Comentario", p.comment || "—"],
    ]

    const html = `
      <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;max-width:520px">
        <h2 style="margin:0 0 12px;color:#18140F">${escapeHtml(subject)}</h2>
        <table cellpadding="6" style="font-size:14px;color:#1C1C1C">
          ${lines
            .map(([k, v]) => `<tr><td style="color:#6B6B6B">${escapeHtml(k)}</td><td><strong>${escapeHtml(v)}</strong></td></tr>`)
            .join("")}
        </table>
      </div>`

    const text = [subject, "", ...lines.map(([k, v]) => `${k}: ${v}`)].join("\n")

    const { error } = await getResend().emails.send(
      { from: FROM, to, subject, html, text },
      { idempotencyKey: `review-alert-${p.bookingId}-${p.reason}` }
    )

    if (error) {
      console.error("REVIEW ALERT EMAIL SEND ERROR:", error)
      return false
    }
    return true
  } catch (error) {
    console.error("REVIEW ALERT EMAIL ERROR:", error)
    return false
  }
}
