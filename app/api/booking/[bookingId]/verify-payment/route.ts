import { NextRequest, NextResponse } from "next/server"
import { getSupabase } from "@/lib/services/supabase"
import { fetchWompiTransaction, getWompiPublicKey } from "@/lib/services/wompi"
import { buildSurplusReference } from "@/lib/utils/bookingSurplusReference"
import { checkRateLimit, getClientIp } from "@/lib/utils/rateLimit"
import { reportServerError } from "@/lib/services/errorAlert"

// Appelée depuis /reservar/seguimiento juste après le Widget Wompi (retour
// synchrone du callback .open(), ou redirection ?id=... pour PSE/Nequi) —
// feedback rapide pour le bénéficiaire, jamais la source de vérité (c'est le
// webhook Wompi étendu côté site vitrine qui finalise en premier dans
// l'immense majorité des cas ; cette route vérifie auprès de Wompi et, si
// besoin, finalise elle-même en secours). Même pattern que
// Web Site\vivabox\src\app\api\checkout\verify\route.ts.
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ bookingId: string }> }
) {
  try {
    const { bookingId } = await params

    // Chaque appel interroge l'API Wompi : on borne par IP pour qu'un client
    // ne puisse pas s'en servir comme relais ni saturer notre quota.
    const allowed = await checkRateLimit(getSupabase(), `ip:${getClientIp(req)}`, "verify_payment", 20, 15)
    if (!allowed) {
      return NextResponse.json({ success: false, error: "TOO_MANY_ATTEMPTS" }, { status: 429 })
    }

    const body = await req.json().catch(() => ({}))
    const transactionId = typeof body.transactionId === "string" ? body.transactionId : ""

    if (!transactionId) {
      return NextResponse.json({ success: false, error: "MISSING_PARAMS" })
    }

    const transaction = await fetchWompiTransaction(transactionId, getWompiPublicKey())

    if (!transaction) {
      return NextResponse.json({ success: false, error: "TRANSACTION_NOT_FOUND" })
    }

    const expectedReference = buildSurplusReference(bookingId)
    if (transaction.reference !== expectedReference) {
      console.error(`BOOKING VERIFY-PAYMENT: reference mismatch tx=${transactionId} expected=${expectedReference} got=${transaction.reference}`)
      return NextResponse.json({ success: false, error: "REFERENCE_MISMATCH" })
    }

    if (transaction.status === "PENDING") {
      return NextResponse.json({ success: true, status: "pending" })
    }

    if (transaction.status !== "APPROVED") {
      return NextResponse.json({ success: true, status: "declined" })
    }

    const supabase = getSupabase()

    // Transition atomique 'pending' -> 'paid' : si le webhook a déjà gagné la
    // course, cet update ne touche aucune ligne (statut plus 'pending') mais
    // on répond quand même "paid" au front, ce qui est bien l'état réel.
    const { error: updateError } = await supabase
      .from("bookings")
      .update({ extra_payment_status: "paid", extra_paid_at: new Date().toISOString() })
      .eq("id", bookingId)
      .eq("extra_payment_status", "pending")

    if (updateError) {
      reportServerError(req, "BOOKING VERIFY-PAYMENT UPDATE ERROR", updateError)
      return NextResponse.json({ success: false, error: "SERVER_ERROR" })
    }

    return NextResponse.json({ success: true, status: "approved" })

  } catch (error) {
    reportServerError(req, "BOOKING VERIFY-PAYMENT ERROR", error)
    return NextResponse.json({ success: false, error: "SERVER_ERROR" }, { status: 500 })
  }
}
