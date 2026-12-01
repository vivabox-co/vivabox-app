import { NextRequest, NextResponse } from 'next/server';
import { getSupabase } from "@/lib/services/supabase"
import { hashSessionToken } from "@/lib/utils/sessionToken"
import { parseReviewInput, isLowRating } from "@/lib/utils/reviewInput"
import { sendReviewAlertEmail } from "@/lib/services/reviewAlertEmail"

const UNIQUE_VIOLATION = "23505"

// Table booking_reviews : voir docs/sql/booking_reviews.sql (migration
// idempotente, À EXÉCUTER DANS SUPABASE avant de déployer cette route).
//   id, booking_id (unique), activation_code_id, rating 1..5, comment,
//   reasons text[], vivabox_ease, wants_contact, created_at, updated_at.
//
// L'avis se remplit par étapes (note → motifs → réservation Vivabox →
// commentaire) : le 1er POST crée la ligne avec la note, les suivants (sans
// `rating`) la complètent. Tout passe par POST (pas PATCH) : le proxy laisse
// passer les PATCH sur /api/booking/* sans session (voir proxy.ts, règle
// 1ter), ici on garde donc la vérification de session de resolveOwnedBooking.

const REVIEW_COLUMNS = "rating, comment, reasons, vivabox_ease, wants_contact, created_at"

async function resolveOwnedBooking(req: NextRequest, bookingId: string) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
                || req.cookies.get('vb_session')?.value;
  if (!token) return { error: NextResponse.json({ success: false, error: "NO_SESSION" }, { status: 401 }) }

  const supabase = getSupabase()

  const { data: session, error: sessionError } = await supabase
    .from("activation_sessions")
    .select("activation_code_id, expires_at, revoked_at")
    .eq("token_hash", hashSessionToken(token))
    .maybeSingle()

  if (sessionError) {
    console.error("BOOKING REVIEW SESSION ERROR:", sessionError)
    return { error: NextResponse.json({ success: false, error: "SERVER_ERROR" }) }
  }
  if (!session || session.revoked_at || new Date(session.expires_at) < new Date()) {
    return { error: NextResponse.json({ success: false, error: "INVALID_SESSION" }) }
  }

  const { data: booking, error: bookingError } = await supabase
    .from("bookings")
    .select("id, activation_code_id, status, experience_code")
    .eq("id", bookingId)
    .maybeSingle()

  if (bookingError) {
    console.error("BOOKING REVIEW FETCH ERROR:", bookingError)
    return { error: NextResponse.json({ success: false, error: "SERVER_ERROR" }) }
  }
  if (!booking || booking.activation_code_id !== session.activation_code_id) {
    return { error: NextResponse.json({ success: false, error: "BOOKING_NOT_FOUND" }) }
  }

  return { supabase, booking }
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ bookingId: string }> }
) {
  try {
    const { bookingId } = await params;
    const resolved = await resolveOwnedBooking(req, bookingId)
    if (resolved.error) return resolved.error
    const { supabase, booking } = resolved

    const { data: review, error } = await supabase
      .from("booking_reviews")
      .select(REVIEW_COLUMNS)
      .eq("booking_id", booking.id)
      .maybeSingle()

    if (error) {
      console.error("BOOKING REVIEW GET ERROR:", error)
      return NextResponse.json({ success: false, error: "SERVER_ERROR" });
    }

    return NextResponse.json({ success: true, data: review });

  } catch (error) {
    console.error("BOOKING REVIEW GET ERROR:", error)
    return NextResponse.json({ success: false, error: "SERVER_ERROR" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ bookingId: string }> }
) {
  try {
    const { bookingId } = await params;
    const resolved = await resolveOwnedBooking(req, bookingId)
    if (resolved.error) return resolved.error
    const { supabase, booking } = resolved

    // On ne laisse laisser un avis qu'une fois l'expérience vécue.
    if (booking.status !== "completed") {
      return NextResponse.json({ success: false, error: "INVALID_STATUS" });
    }

    const parsed = parseReviewInput(await req.json().catch(() => null))
    if (!parsed.ok) {
      return NextResponse.json({ success: false, error: "INVALID_INPUT" }, { status: 400 });
    }
    const input = parsed.data

    const { data: existing, error: existingError } = await supabase
      .from("booking_reviews")
      .select("rating, wants_contact")
      .eq("booking_id", booking.id)
      .maybeSingle<{ rating: number; wants_contact: boolean }>()

    if (existingError) {
      console.error("BOOKING REVIEW LOOKUP ERROR:", existingError)
      return NextResponse.json({ success: false, error: "SERVER_ERROR" });
    }

    let review: Record<string, unknown> | null = null

    if (!existing) {
      // 1er envoi : la note est obligatoire, elle crée la ligne.
      if (input.rating === undefined) {
        return NextResponse.json({ success: false, error: "RATING_REQUIRED" }, { status: 400 });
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
          return NextResponse.json({ success: false, error: "ALREADY_REVIEWED" });
        }
        console.error("BOOKING REVIEW INSERT ERROR:", insertError)
        return NextResponse.json({ success: false, error: "SERVER_ERROR" });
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
        return NextResponse.json({ success: false, error: "ALREADY_REVIEWED" });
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
        return NextResponse.json({ success: false, error: "SERVER_ERROR" });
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

    return NextResponse.json({ success: true, data: review });

  } catch (error) {
    console.error("BOOKING REVIEW POST ERROR:", error)
    return NextResponse.json({ success: false, error: "SERVER_ERROR" }, { status: 500 });
  }
}
