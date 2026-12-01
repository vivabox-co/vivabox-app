import type { SupabaseClient } from "@supabase/supabase-js"
import { parseReviewInput, isLowRating } from "@/lib/utils/reviewInput"
import { sendReviewAlertEmail } from "@/lib/services/reviewAlertEmail"

const UNIQUE_VIOLATION = "23505"

export const REVIEW_COLUMNS = "rating, comment, reasons, vivabox_ease, wants_contact, created_at"

export type ReviewBooking = {
  id: string
  activation_code_id: string
  status: string
  experience_code: string
}

export type SubmitResult = { body: Record<string, unknown>; status?: number }

// Écriture d'un avis, commune à la route avec session et à la route à jeton :
// le 1er envoi crée la ligne avec la note, les suivants (sans `rating`) la
// complètent ; la note ne se réécrit jamais. L'appelant a déjà prouvé que la
// réservation appartient bien à la personne (session ou jeton).
export async function submitReview(
  supabase: SupabaseClient,
  booking: ReviewBooking,
  rawBody: unknown
): Promise<SubmitResult> {
  // On ne laisse laisser un avis qu'une fois l'expérience vécue.
  if (booking.status !== "completed") {
    return { body: { success: false, error: "INVALID_STATUS" } }
  }

  const parsed = parseReviewInput(rawBody)
  if (!parsed.ok) {
    return { body: { success: false, error: "INVALID_INPUT" }, status: 400 }
  }
  const input = parsed.data

  const { data: existing, error: existingError } = await supabase
    .from("booking_reviews")
    .select("rating, wants_contact")
    .eq("booking_id", booking.id)
    .maybeSingle<{ rating: number; wants_contact: boolean }>()

  if (existingError) {
    console.error("BOOKING REVIEW LOOKUP ERROR:", existingError)
    return { body: { success: false, error: "SERVER_ERROR" } }
  }

  let review: Record<string, unknown> | null = null

  if (!existing) {
    // 1er envoi : la note est obligatoire, elle crée la ligne.
    if (input.rating === undefined) {
      return { body: { success: false, error: "RATING_REQUIRED" }, status: 400 }
    }

    const { data, error: insertError } = await supabase
      .from("booking_reviews")
      .insert({
        booking_id: booking.id,
        activation_code_id: booking.activation_code_id,
        rating: input.rating,
        comment: input.comment ?? null,
        reasons: input.reasons ?? [],
        vivabox_ease: input.vivaboxEase ?? null,
        wants_contact: input.wantsContact ?? false,
      })
      .select(REVIEW_COLUMNS)
      .single()

    if (insertError) {
      if (insertError.code === UNIQUE_VIOLATION) {
        return { body: { success: false, error: "ALREADY_REVIEWED" } }
      }
      console.error("BOOKING REVIEW INSERT ERROR:", insertError)
      return { body: { success: false, error: "SERVER_ERROR" } }
    }
    review = data

    if (isLowRating(input.rating) || input.wantsContact) {
      await sendReviewAlertEmail({
        supabase,
        bookingId: booking.id,
        activationCodeId: booking.activation_code_id,
        experienceCode: booking.experience_code,
        reason: input.wantsContact ? "wants_contact" : "low_rating",
        rating: input.rating,
        reasons: input.reasons,
        comment: input.comment,
      })
    }
  } else {
    // La note ne se réécrit pas (une opinion donnée reste donnée).
    if (input.rating !== undefined) {
      return { body: { success: false, error: "ALREADY_REVIEWED" } }
    }

    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() }
    if (input.reasons !== undefined) patch.reasons = input.reasons
    if (input.vivaboxEase !== undefined) patch.vivabox_ease = input.vivaboxEase
    if (input.comment !== undefined) patch.comment = input.comment
    if (input.wantsContact !== undefined) patch.wants_contact = input.wantsContact

    const { data, error: updateError } = await supabase
      .from("booking_reviews")
      .update(patch)
      .eq("booking_id", booking.id)
      .select(REVIEW_COLUMNS)
      .single()

    if (updateError) {
      console.error("BOOKING REVIEW UPDATE ERROR:", updateError)
      return { body: { success: false, error: "SERVER_ERROR" } }
    }
    review = data

    // Case « me escriban » cochée plus tard, à la dernière étape.
    if (input.wantsContact && !existing.wants_contact) {
      await sendReviewAlertEmail({
        supabase,
        bookingId: booking.id,
        activationCodeId: booking.activation_code_id,
        experienceCode: booking.experience_code,
        reason: "wants_contact",
        rating: existing.rating,
        reasons: (data as { reasons?: string[] } | null)?.reasons,
        comment: (data as { comment?: string | null } | null)?.comment,
      })
    }
  }

  return { body: { success: true, data: review } }
}
