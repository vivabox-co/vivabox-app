import { NextRequest, NextResponse } from 'next/server';
import { getSupabase } from "@/lib/services/supabase"
import { hashSessionToken } from "@/lib/utils/sessionToken"
import { submitReview, REVIEW_COLUMNS } from "@/lib/services/reviewSubmit"
import { reportServerError } from "@/lib/services/errorAlert"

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
    reportServerError(req, "BOOKING REVIEW SESSION ERROR", sessionError)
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
    reportServerError(req, "BOOKING REVIEW FETCH ERROR", bookingError)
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
      reportServerError(req, "BOOKING REVIEW GET ERROR", error)
      return NextResponse.json({ success: false, error: "SERVER_ERROR" });
    }

    return NextResponse.json({ success: true, data: review });

  } catch (error) {
    reportServerError(req, "BOOKING REVIEW GET ERROR", error)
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

    // Écriture partagée avec la route à jeton (/api/opinion/[token]).
    const result = await submitReview(supabase, booking, await req.json().catch(() => null))
    return NextResponse.json(result.body, result.status ? { status: result.status } : undefined);

  } catch (error) {
    reportServerError(req, "BOOKING REVIEW POST ERROR", error)
    return NextResponse.json({ success: false, error: "SERVER_ERROR" }, { status: 500 });
  }
}
