import type { SupabaseClient } from "@supabase/supabase-js"
import { firstName } from "./beneficiaryEmail"
import { buildReviewEmail } from "./reviewEmail"
import { sendContentEmail } from "./guardianEmail"
import { loadExperiencesForBookings } from "./experienceCatalog"
import { reviewLinkUrl } from "./reviewLink"

// Email « ¿Cómo te fue? » : dès que l'équipe marque l'expérience terminée
// (sendReviewRequestNow), sinon le lendemain de l'expérience (cron de 9 h
// Bogotá, filet pour les clôtures automatiques), puis UNE relance 2 jours plus tard si aucun avis. L'envoi est réservé AVANT
// d'écrire à la personne (UPDATE conditionnel sur la colonne *_sent_at nulle),
// donc jamais deux fois ; en cas d'échec d'envoi, la réservation est libérée
// pour le prochain passage. Colonnes : docs/sql/review_requests.sql.

// Fenêtre de rattrapage : une expérience plus ancienne ne reçoit pas d'email
// (évite d'écrire à d'anciens bénéficiaires au premier déploiement).
export const REQUEST_WINDOW_DAYS = 3
export const REMINDER_WINDOW_DAYS = 10
// 47 h et non 48 : le cron ne tombe pas à la seconde près, sinon la relance
// glisserait d'un jour.
export const REMINDER_DELAY_HOURS = 47

type Row = {
  id: string
  activation_code_id: string
  experience_code: string
  requested_date: string
}

export function shiftDate(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function todayBogota(now = new Date()): string {
  return now.toLocaleDateString("en-CA", { timeZone: "America/Bogota" })
}

type Kind = "request" | "reminder"
type ExperienceInfo = { title: string; image?: string }

export async function sendReviewRequests(
  supabase: SupabaseClient,
  now = new Date()
): Promise<{ sent: number; reminders: number }> {
  if (!reviewLinkUrl("00000000-0000-4000-8000-000000000000")) {
    console.error("REVIEW REQUESTS SKIPPED: no REVIEW_LINK_SECRET / CRON_SECRET")
    return { sent: 0, reminders: 0 }
  }

  const today = todayBogota(now)
  const experiences = await loadExperienceInfo()

  const sent = await processKind(supabase, "request", now, today, experiences)
  const reminders = await processKind(supabase, "reminder", now, today, experiences)
  return { sent, reminders }
}

async function loadExperienceInfo(): Promise<Map<string, ExperienceInfo>> {
  try {
    return new Map((await loadExperiencesForBookings()).map((e) => [e.id, { title: e.title, image: e.image }]))
  } catch (snapshotError) {
    console.error("REVIEW REQUEST EXPERIENCE SNAPSHOT ERROR:", snapshotError)
    return new Map()
  }
}

async function processKind(
  supabase: SupabaseClient,
  kind: Kind,
  now: Date,
  today: string,
  experiences: Map<string, ExperienceInfo>
): Promise<number> {
  const column = kind === "request" ? "review_email_sent_at" : "review_reminder_sent_at"

  let query = supabase
    .from("bookings")
    .select("id, activation_code_id, experience_code, requested_date")
    .eq("status", "completed")
    .is(column, null)

  if (kind === "request") {
    query = query.gte("requested_date", shiftDate(today, -REQUEST_WINDOW_DAYS)).lte("requested_date", shiftDate(today, -1))
  } else {
    query = query
      .gte("requested_date", shiftDate(today, -REMINDER_WINDOW_DAYS))
      // Clôturée à la main avant la date : pas de relance avant l'expérience.
      .lte("requested_date", shiftDate(today, -1))
      .not("review_email_sent_at", "is", null)
      .lte("review_email_sent_at", new Date(now.getTime() - REMINDER_DELAY_HOURS * 3_600_000).toISOString())
  }

  const { data: bookings, error } = await query.returns<Row[]>()
  if (error) {
    console.error(`REVIEW ${kind} QUERY ERROR:`, error)
    return 0
  }
  if (!bookings?.length) return 0

  // Déjà un avis (même incomplet) : on n'écrit plus.
  const { data: reviews, error: reviewsError } = await supabase
    .from("booking_reviews")
    .select("booking_id")
    .in("booking_id", bookings.map((b) => b.id))
    .returns<{ booking_id: string }[]>()
  if (reviewsError) {
    console.error(`REVIEW ${kind} REVIEWS LOOKUP ERROR:`, reviewsError)
    return 0
  }
  const reviewed = new Set((reviews ?? []).map((r) => r.booking_id))
  const due = bookings.filter((b) => !reviewed.has(b.id))
  if (!due.length) return 0

  const { data: codes } = await supabase
    .from("activation_codes")
    .select("id, beneficiary_name, beneficiary_email")
    .in("id", [...new Set(due.map((b) => b.activation_code_id))])
    .returns<CodeRow[]>()
  const codeById = new Map((codes ?? []).map((c) => [c.id, c]))

  let count = 0
  for (const b of due) {
    const code = codeById.get(b.activation_code_id)
    if (!code) continue
    if ((await claimAndSend(supabase, kind, b, code, now, experiences)) === "sent") count++
  }
  return count
}

type CodeRow = { id: string; beneficiary_name: string | null; beneficiary_email: string | null }

async function claimAndSend(
  supabase: SupabaseClient,
  kind: Kind,
  b: Row,
  code: CodeRow,
  now: Date,
  experiences: Map<string, ExperienceInfo>
): Promise<ReviewSendResult> {
  const column = kind === "request" ? "review_email_sent_at" : "review_reminder_sent_at"
  if (!code.beneficiary_email) return "failed"
  const url = reviewLinkUrl(b.id)
  if (!url) return "failed"

  // Réservation atomique : une seule exécution gagne cette ligne.
  const { data: claimed, error: claimError } = await supabase
    .from("bookings")
    .update({ [column]: now.toISOString() })
    .eq("id", b.id)
    .is(column, null)
    .select("id")
  if (claimError) {
    console.error(`REVIEW ${kind} CLAIM ERROR:`, claimError)
    return "failed"
  }
  if (!claimed?.length) return "already"

  const first = firstName(code.beneficiary_name || "")
  const ok = await sendContentEmail({
    to: code.beneficiary_email,
    greeting: first ? `Hola ${first},` : "Hola,",
    content: buildReviewEmail({
      kind,
      firstName: first,
      experienceTitle: experiences.get(b.experience_code)?.title ?? b.experience_code,
      image: experiences.get(b.experience_code)?.image,
      reviewUrl: url,
    }),
    idempotencyKey: kind === "request" ? `opinion-${b.id}` : `opinion-reminder-${b.id}`,
    logLabel: `REVIEW ${kind.toUpperCase()} EMAIL`,
  })
  if (ok) return "sent"

  // Libère la ligne (email invalide ou envoi en échec) : prochain passage.
  await supabase.from("bookings").update({ [column]: null }).eq("id", b.id)
  return "failed"
}

export type ReviewSendResult = "sent" | "already" | "failed"

// Envoi immédiat pour UNE réservation que l'équipe vient de marquer terminée.
// Une date à venir est acceptée (le clic fait foi), mais pas une expérience
// vieille de plus de REMINDER_WINDOW_DAYS : on n'écrit pas à d'anciens
// bénéficiaires. Même réservation atomique que le cron, qui ne renverra rien.
export async function sendReviewRequestNow(
  supabase: SupabaseClient,
  bookingId: string,
  now = new Date()
): Promise<ReviewSendResult> {
  const { data: bookings, error } = await supabase
    .from("bookings")
    .select("id, activation_code_id, experience_code, requested_date")
    .eq("id", bookingId)
    .eq("status", "completed")
    .returns<Row[]>()
  const booking = bookings?.[0]
  if (error || !booking) {
    console.error("REVIEW NOW BOOKING LOOKUP ERROR:", error ?? `booking ${bookingId} not completed`)
    return "failed"
  }

  if (booking.requested_date < shiftDate(todayBogota(now), -REMINDER_WINDOW_DAYS)) {
    console.warn(`REVIEW NOW SKIPPED: booking=${bookingId} experience too old (${booking.requested_date})`)
    return "failed"
  }

  const { data: reviews, error: reviewsError } = await supabase
    .from("booking_reviews")
    .select("booking_id")
    .in("booking_id", [bookingId])
    .returns<{ booking_id: string }[]>()
  if (reviewsError) {
    console.error("REVIEW NOW REVIEWS LOOKUP ERROR:", reviewsError)
    return "failed"
  }
  if (reviews?.length) return "already"

  const { data: codes } = await supabase
    .from("activation_codes")
    .select("id, beneficiary_name, beneficiary_email")
    .in("id", [booking.activation_code_id])
    .returns<CodeRow[]>()
  if (!codes?.[0]) return "failed"

  return claimAndSend(supabase, "request", booking, codes[0], now, await loadExperienceInfo())
}
