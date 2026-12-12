import { NextRequest, NextResponse } from "next/server"
import { getSupabase } from "@/lib/services/supabase"
import { hashSessionToken } from "@/lib/utils/sessionToken"
import { computeIntegritySignature, getWompiPublicKey, isOnlinePaymentAvailable } from "@/lib/services/wompi"
import { buildSurplusReference } from "@/lib/utils/bookingSurplusReference"
import { reportServerError } from "@/lib/services/errorAlert"

// Démarre le paiement du supplément "personas extra" — uniquement possible
// une fois la reserva confirmée par le lugar (extra_payment_status passe à
// 'pending' depuis vivabox-operativo/reservas/actions.ts, jamais avant :
// voir la décision produit sur ce flow).
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ bookingId: string }> }
) {
  try {
    const { bookingId } = await params
    const token = req.headers.get("authorization")?.replace("Bearer ", "")
                  || req.cookies.get("vb_session")?.value

    if (!token) {
      return NextResponse.json({ success: false, error: "NO_SESSION" }, { status: 401 })
    }

    const supabase = getSupabase()

    const { data: session, error: sessionError } = await supabase
      .from("activation_sessions")
      .select("activation_code_id, expires_at, revoked_at")
      .eq("token_hash", hashSessionToken(token))
      .maybeSingle()

    if (sessionError) {
      reportServerError(req, "BOOKING PAY SESSION ERROR", sessionError)
      return NextResponse.json({ success: false, error: "SERVER_ERROR" })
    }

    if (!session || session.revoked_at || new Date(session.expires_at) < new Date()) {
      return NextResponse.json({ success: false, error: "INVALID_SESSION" })
    }

    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select("id, activation_code_id, status, extra_people_amount, extra_payment_status")
      .eq("id", bookingId)
      .maybeSingle()

    if (bookingError) {
      reportServerError(req, "BOOKING PAY FETCH ERROR", bookingError)
      return NextResponse.json({ success: false, error: "SERVER_ERROR" })
    }

    if (!booking || booking.activation_code_id !== session.activation_code_id) {
      return NextResponse.json({ success: false, error: "BOOKING_NOT_FOUND" })
    }

    if (booking.extra_payment_status === "paid") {
      return NextResponse.json({ success: false, error: "ALREADY_PAID" })
    }

    if (booking.status !== "confirmed" || booking.extra_payment_status !== "pending" || !booking.extra_people_amount) {
      return NextResponse.json({ success: false, error: "PAYMENT_NOT_AVAILABLE" })
    }

    if (!isOnlinePaymentAvailable()) {
      return NextResponse.json({ success: false, error: "PAYMENT_UNAVAILABLE" })
    }

    const reference = buildSurplusReference(booking.id)
    const currency = "COP"
    const amountInCents = booking.extra_people_amount * 100

    const signature = computeIntegritySignature({ reference, amountInCents, currency })

    const origin = new URL(req.url).origin
    const redirectUrl = `${origin}/reservar/seguimiento/${booking.id}`

    return NextResponse.json({
      success: true,
      wompi: {
        publicKey: getWompiPublicKey(),
        currency,
        amountInCents,
        reference,
        signature,
        redirectUrl,
      },
    })

  } catch (error) {
    reportServerError(req, "BOOKING PAY ERROR", error)
    return NextResponse.json({ success: false, error: "SERVER_ERROR" }, { status: 500 })
  }
}
