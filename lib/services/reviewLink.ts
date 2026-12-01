import type { SupabaseClient } from "@supabase/supabase-js"
import { APP_URL } from "@/lib/constants/site"
import { signReviewToken, verifyReviewToken } from "@/lib/utils/reviewToken"
import type { ReviewBooking } from "./reviewSubmit"

// Lien d'avis sans connexion : /opinion/<id>.<signature>. Le jeton ne donne
// accès qu'à l'avis de CETTE réservation (voir lib/utils/reviewToken.ts) et
// expire REVIEW_LINK_DAYS jours après la date de l'expérience.

export const REVIEW_LINK_DAYS = 45

export function reviewLinkUrl(bookingId: string): string | null {
  const token = signReviewToken(bookingId)
  return token ? `${APP_URL}/opinion/${token}` : null
}

// Dernier jour (YYYY-MM-DD, Bogotá) où le lien fonctionne.
export function reviewLinkLastDay(requestedDate: string): string {
  const d = new Date(`${requestedDate}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + REVIEW_LINK_DAYS)
  return d.toISOString().slice(0, 10)
}

export type ReviewLinkLookup =
  | {
      ok: true
      booking: ReviewBooking
      requestedDate: string | null
      beneficiaryName: string
    }
  | { ok: false; error: "INVALID_LINK" | "EXPIRED" | "SERVER_ERROR" }

// Résout un jeton en réservation. N'expose rien d'autre que ce qu'il faut à
// la page : jamais d'email, de code d'activation ni d'autres réservations.
export async function lookupReviewToken(supabase: SupabaseClient, token: string): Promise<ReviewLinkLookup> {
  const bookingId = verifyReviewToken(token)
  if (!bookingId) return { ok: false, error: "INVALID_LINK" }

  const { data: booking, error } = await supabase
    .from("bookings")
    .select("id, activation_code_id, status, experience_code, requested_date")
    .eq("id", bookingId)
    .maybeSingle<ReviewBooking & { requested_date: string | null }>()

  if (error) {
    console.error("REVIEW LINK LOOKUP ERROR:", error)
    return { ok: false, error: "SERVER_ERROR" }
  }
  if (!booking) return { ok: false, error: "INVALID_LINK" }

  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" })
  if (booking.requested_date && today > reviewLinkLastDay(booking.requested_date)) {
    return { ok: false, error: "EXPIRED" }
  }

  const { data: code } = await supabase
    .from("activation_codes")
    .select("beneficiary_name")
    .eq("id", booking.activation_code_id)
    .maybeSingle<{ beneficiary_name: string | null }>()

  return {
    ok: true,
    booking: {
      id: booking.id,
      activation_code_id: booking.activation_code_id,
      status: booking.status,
      experience_code: booking.experience_code,
    },
    requestedDate: booking.requested_date,
    beneficiaryName: code?.beneficiary_name ?? "",
  }
}
