import type { SupabaseClient } from "@supabase/supabase-js"
import { getResend } from "./email"
import {
  FROM,
  REPLY_TO,
  firstName,
  renderHtml,
  renderText,
  type Content,
} from "./beneficiaryEmail"
import { formatDateEs } from "@/lib/utils/formatDateEs"
import { loadPublishedExperiences } from "./experienceCatalog"
import { APP_URL } from "@/lib/constants/site"
import { isValidEmail } from "@/lib/utils/isValidEmail"
import { maskCode } from "@/lib/utils/maskCode"

// Emails liés à l'adulte responsable d'un bénéficiaire mineur. Même gabarit
// visuel que beneficiaryEmail.ts ; tous best-effort (ne lèvent jamais).

export async function sendContentEmail(params: {
  to: string
  greeting: string
  content: Content
  idempotencyKey: string
  logLabel: string
}): Promise<boolean> {
  const to = params.to.trim()
  if (!isValidEmail(to)) return false
  try {
    const { error } = await getResend().emails.send(
      {
        from: FROM,
        to,
        replyTo: REPLY_TO,
        subject: params.content.subject,
        html: renderHtml(params.greeting, params.content),
        text: renderText(params.greeting, params.content),
      },
      { idempotencyKey: params.idempotencyKey }
    )
    if (error) {
      console.error(`${params.logLabel} SEND ERROR:`, error)
      return false
    }
    return true
  } catch (error) {
    console.error(`${params.logLabel} ERROR:`, error)
    return false
  }
}

function greetingFor(name: string | null | undefined) {
  const first = firstName(name || "")
  return first ? `Hola ${first},` : "Hola,"
}

// Copie envoyée à l'adulte à l'activation d'une box par un mineur : preuve
// qu'il a été informé, et moyen de réagir s'il n'était pas au courant.
export async function sendGuardianActivationEmail(params: {
  guardianName: string
  guardianEmail: string
  beneficiaryName: string
  code: string
}): Promise<boolean> {
  const content: Content = {
    subject: `${firstName(params.beneficiaryName) || "Un menor"} activó una Vivabox contigo como adulto responsable`,
    title: "Activaste una Vivabox como adulto responsable",
    paragraphs: [
      `${params.beneficiaryName} activó una Vivabox y te indicó como su mamá, papá o tutor/a. Se registró tu autorización y la aceptación de los Términos y la Política de Datos en su nombre.`,
      "Cuando quiera reservar una fecha, te enviaremos un correo para que lo confirmes. Si no sabías de esto, responde este correo y lo revisamos de inmediato.",
    ],
    rows: [["Código", maskCode(params.code)]],
    cta: null,
  }
  return sendContentEmail({
    to: params.guardianEmail,
    greeting: greetingFor(params.guardianName),
    content,
    idempotencyKey: `guardian-activation-${params.code}`,
    logLabel: "GUARDIAN ACTIVATION EMAIL",
  })
}

type GuardianBookingRow = {
  id: string
  activation_code_id: string
  experience_code: string
  requested_date: string | null
  requested_dates: string[] | null
  extra_people: number | null
  guardian_expires_at: string | null
}

async function loadContext(supabase: SupabaseClient, bookingId: string) {
  const { data: booking } = await supabase
    .from("bookings")
    .select("id, activation_code_id, experience_code, requested_date, requested_dates, extra_people, guardian_expires_at")
    .eq("id", bookingId)
    .maybeSingle<GuardianBookingRow>()
  if (!booking) return null

  const { data: code } = await supabase
    .from("activation_codes")
    .select("beneficiary_name, beneficiary_email, guardian_name, guardian_email")
    .eq("id", booking.activation_code_id)
    .maybeSingle<{
      beneficiary_name: string | null
      beneficiary_email: string | null
      guardian_name: string | null
      guardian_email: string | null
    }>()
  if (!code) return null

  let experienceTitle = booking.experience_code
  try {
    const experiences = await loadPublishedExperiences()
    const match = experiences.find((e) => e.id === booking.experience_code)
    if (match) experienceTitle = match.title
  } catch (snapshotError) {
    console.error("GUARDIAN EMAIL EXPERIENCE SNAPSHOT ERROR:", snapshotError)
  }

  return { booking, code, experienceTitle }
}

// Demande de confirmation envoyée à l'adulte pour UNE réservation. `token` est
// le jeton brut (seul son hash est en base) ; `nonce` rend la clé
// d'idempotence unique à chaque envoi/renvoi.
export async function sendGuardianBookingRequestEmail(
  supabase: SupabaseClient,
  bookingId: string,
  token: string,
  nonce: string
): Promise<boolean> {
  const ctx = await loadContext(supabase, bookingId)
  if (!ctx || !ctx.code.guardian_email) {
    console.error(`GUARDIAN REQUEST EMAIL: missing context for booking=${bookingId}`)
    return false
  }

  const { booking, code, experienceTitle } = ctx
  const beneficiary = code.beneficiary_name || "Tu hijo/a"
  const dates = (booking.requested_dates?.length ? booking.requested_dates : booking.requested_date ? [booking.requested_date] : [])
    .map(formatDateEs)
  const hours = booking.guardian_expires_at
    ? Math.max(1, Math.round((new Date(booking.guardian_expires_at).getTime() - Date.now()) / 3_600_000))
    : 48

  const content: Content = {
    subject: `${firstName(beneficiary)} quiere reservar su experiencia — necesitamos tu confirmación`,
    title: `${firstName(beneficiary)} quiere reservar su experiencia`,
    paragraphs: [
      `${beneficiary} eligió una experiencia Vivabox y, para reservarla, necesitamos tu confirmación como adulto responsable.`,
      `Este enlace es personal y vence en ${hours} horas.`,
    ],
    rows: [
      ["Experiencia", experienceTitle],
      ...(dates.length ? ([["Fechas propuestas", dates.join(" · ")]] as [string, string][]) : []),
      ...(booking.extra_people ? ([["Personas extra", String(booking.extra_people)]] as [string, string][]) : []),
    ],
    cta: { label: "Revisar y confirmar", url: `${APP_URL}/adulto/${token}` },
  }

  return sendContentEmail({
    to: code.guardian_email ?? "",
    greeting: greetingFor(code.guardian_name),
    content,
    idempotencyKey: `guardian-request-${bookingId}-${nonce}`,
    logLabel: "GUARDIAN REQUEST EMAIL",
  })
}

// Avisa al bénéficiaire de la décision de l'adulte (ou de l'expiration).
export async function sendGuardianDecisionEmail(
  supabase: SupabaseClient,
  bookingId: string,
  decision: "approved" | "declined" | "expired"
): Promise<boolean> {
  const ctx = await loadContext(supabase, bookingId)
  if (!ctx || !ctx.code.beneficiary_email) return false

  const { code, experienceTitle } = ctx
  const guardian = code.guardian_name || "Tu adulto responsable"
  const trackingUrl = `${APP_URL}/reservar/seguimiento/${bookingId}`

  let content: Content
  if (decision === "approved") {
    content = {
      subject: `${guardian} confirmó tu solicitud — ${experienceTitle}`,
      title: "¡Tu adulto responsable confirmó!",
      paragraphs: [
        `${guardian} confirmó tu solicitud. Ya estamos verificando disponibilidad con el lugar para "${experienceTitle}".`,
        "Te avisamos por aquí en cuanto tengamos una respuesta.",
      ],
      rows: [["Experiencia", experienceTitle]],
      cta: { label: "Ver seguimiento", url: trackingUrl },
    }
  } else if (decision === "declined") {
    content = {
      subject: `Tu solicitud no fue autorizada — ${experienceTitle}`,
      title: "Tu solicitud no fue autorizada",
      paragraphs: [
        `${guardian} no autorizó esta reserva. Tu código sigue activo: puedes elegir otra experiencia cuando quieras.`,
      ],
      rows: [["Experiencia", experienceTitle]],
      cta: { label: "Elegir otra experiencia", url: `${APP_URL}/mapa` },
    }
  } else {
    content = {
      subject: `Tu solicitud venció — ${experienceTitle}`,
      title: "Tu solicitud venció",
      paragraphs: [
        `${guardian} no alcanzó a confirmar a tiempo. Tu código sigue activo: puedes volver a elegir tu experiencia.`,
      ],
      rows: [["Experiencia", experienceTitle]],
      cta: { label: "Elegir de nuevo", url: `${APP_URL}/mapa` },
    }
  }

  return sendContentEmail({
    to: code.beneficiary_email ?? "",
    greeting: greetingFor(code.beneficiary_name),
    content,
    idempotencyKey: `guardian-decision-${decision}-${bookingId}`,
    logLabel: "GUARDIAN DECISION EMAIL",
  })
}
