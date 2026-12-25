import type { SupabaseClient } from "@supabase/supabase-js"
import { firstName } from "./beneficiaryEmail"
import { loadExperiencesForBookings } from "./experienceCatalog"
import { reviewLinkUrl } from "./reviewLink"
import { shiftDate, todayBogota } from "./reviewRequest"

// Liste « à relancer par WhatsApp » pour l'équipe : envoi À LA MAIN (aucun
// envoi automatique, pas de pont non officiel). Le numéro n'a pas de colonne :
// il est replié dans bookings.message sous la forme « WhatsApp: … » (voir
// POST /api/booking), et peut être absent.

export const FOLLOWUP_WINDOW_DAYS = 10

// « … · WhatsApp: +573001234567 » → chiffres pour wa.me (indicatif Colombie
// ajouté si le numéro est national : 10 chiffres commençant par 3).
export function extractWhatsappDigits(message: string | null): string | null {
  const match = message?.match(/WhatsApp:\s*([^·]+)/i)
  if (!match) return null
  let digits = match[1].replace(/\D/g, "")
  if (digits.length === 10 && digits.startsWith("3")) digits = `57${digits}`
  return digits.length >= 8 && digits.length <= 15 ? digits : null
}

export function buildFollowupMessage(name: string, experienceTitle: string, link: string): string {
  const first = firstName(name)
  return [
    first ? `Hola ${first} 👋` : "Hola 👋",
    `Gracias por vivir "${experienceTitle}" con Vivabox. Nos encantaría saber cómo te fue: son 4 preguntas rápidas y no necesitas iniciar sesión.`,
    link,
  ].join("\n\n")
}

export type Followup = {
  bookingId: string
  name: string
  experience: string
  date: string
  emailSentAt: string | null
  phone: string | null
  link: string
  message: string
  whatsappUrl: string | null
}

type Row = {
  id: string
  activation_code_id: string
  experience_code: string
  requested_date: string
  message: string | null
  review_email_sent_at: string | null
}

export async function listReviewFollowups(supabase: SupabaseClient, now = new Date()): Promise<Followup[]> {
  const today = todayBogota(now)
  const { data: bookings, error } = await supabase
    .from("bookings")
    .select("id, activation_code_id, experience_code, requested_date, message, review_email_sent_at")
    .eq("status", "completed")
    .gte("requested_date", shiftDate(today, -FOLLOWUP_WINDOW_DAYS))
    .order("requested_date", { ascending: false })
    .returns<Row[]>()
  if (error) throw error
  if (!bookings?.length) return []

  const { data: reviews, error: reviewsError } = await supabase
    .from("booking_reviews")
    .select("booking_id")
    .in("booking_id", bookings.map((b) => b.id))
    .returns<{ booking_id: string }[]>()
  if (reviewsError) throw reviewsError
  const reviewed = new Set((reviews ?? []).map((r) => r.booking_id))
  const pending = bookings.filter((b) => !reviewed.has(b.id))
  if (!pending.length) return []

  const { data: codes } = await supabase
    .from("activation_codes")
    .select("id, beneficiary_name, is_test")
    .in("id", [...new Set(pending.map((b) => b.activation_code_id))])
    .returns<{ id: string; beneficiary_name: string | null; is_test?: boolean }[]>()
  const nameByCode = new Map((codes ?? []).map((c) => [c.id, c.beneficiary_name ?? ""]))

  // Les réservations des codes de test ne sont pas à relancer par l'équipe.
  const testIds = new Set((codes ?? []).filter((c) => c.is_test).map((c) => c.id))

  let titles = new Map<string, string>()
  try {
    titles = new Map((await loadExperiencesForBookings()).map((e) => [e.id, e.title]))
  } catch (snapshotError) {
    console.error("REVIEW FOLLOWUPS EXPERIENCE SNAPSHOT ERROR:", snapshotError)
  }

  const result: Followup[] = []
  for (const b of pending) {
    if (testIds.has(b.activation_code_id)) continue
    const link = reviewLinkUrl(b.id)
    if (!link) continue
    const name = nameByCode.get(b.activation_code_id) ?? ""
    const experience = titles.get(b.experience_code) ?? b.experience_code
    const phone = extractWhatsappDigits(b.message)
    const message = buildFollowupMessage(name, experience, link)
    result.push({
      bookingId: b.id,
      name,
      experience,
      date: b.requested_date,
      emailSentAt: b.review_email_sent_at,
      phone,
      link,
      message,
      whatsappUrl: phone ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}` : null,
    })
  }
  return result
}
