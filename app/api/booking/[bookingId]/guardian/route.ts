import { NextRequest, NextResponse } from "next/server"
import { getSupabase } from "@/lib/services/supabase"
import { hashSessionToken } from "@/lib/utils/sessionToken"
import { isValidEmail } from "@/lib/utils/isValidEmail"
import { regenerateGuardianLink } from "@/lib/services/guardian"
import { sendGuardianBookingRequestEmail } from "@/lib/services/guardianEmail"
import { reportServerError } from "@/lib/services/errorAlert"

// Renvoi du lien de confirmation à l'adulte responsable depuis le suivi
// (bénéficiaire mineur), avec correction possible de l'email de l'adulte.
// L'ancien lien cesse d'être valable à chaque renvoi.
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

    const body = await req.json().catch(() => ({}))
    const newEmail = typeof body?.email === "string" ? body.email.trim().toLowerCase().slice(0, 100) : ""

    const supabase = getSupabase()

    const { data: session, error: sessionError } = await supabase
      .from("activation_sessions")
      .select("activation_code_id, expires_at, revoked_at")
      .eq("token_hash", hashSessionToken(token))
      .maybeSingle()

    if (sessionError) {
      reportServerError(req, "GUARDIAN RESEND SESSION ERROR", sessionError)
      return NextResponse.json({ success: false, error: "SERVER_ERROR" })
    }
    if (!session || session.revoked_at || new Date(session.expires_at) < new Date()) {
      return NextResponse.json({ success: false, error: "INVALID_SESSION" })
    }

    if (newEmail) {
      const { data: code } = await supabase
        .from("activation_codes")
        .select("beneficiary_email, guardian_required")
        .eq("id", session.activation_code_id)
        .maybeSingle<{ beneficiary_email: string | null; guardian_required: boolean }>()

      if (!code?.guardian_required) {
        return NextResponse.json({ success: false, error: "NOT_PENDING" })
      }
      if (!isValidEmail(newEmail)) {
        return NextResponse.json({ success: false, error: "INVALID_GUARDIAN_EMAIL" })
      }
      if (newEmail === (code.beneficiary_email ?? "").toLowerCase()) {
        return NextResponse.json({ success: false, error: "GUARDIAN_SAME_EMAIL" })
      }

      const { error: emailError } = await supabase
        .from("activation_codes")
        .update({ guardian_email: newEmail })
        .eq("id", session.activation_code_id)
      if (emailError) {
        reportServerError(req, "GUARDIAN EMAIL UPDATE ERROR", emailError)
        return NextResponse.json({ success: false, error: "SERVER_ERROR" })
      }
    }

    // Un changement d'adresse ignore le délai anti-spam : l'ancienne adresse
    // était peut-être fausse, la personne ne doit pas attendre pour rien.
    if (newEmail) {
      await supabase
        .from("bookings")
        .update({ guardian_last_sent_at: null })
        .eq("id", bookingId)
        .eq("activation_code_id", session.activation_code_id)
        .eq("status", "pending_guardian")
    }

    const result = await regenerateGuardianLink(supabase, bookingId, session.activation_code_id)
    if (!result.ok) {
      return NextResponse.json({ success: false, error: result.error })
    }

    await sendGuardianBookingRequestEmail(supabase, bookingId, result.token, result.nonce)
    return NextResponse.json({ success: true })
  } catch (error) {
    reportServerError(req, "GUARDIAN RESEND ERROR", error)
    return NextResponse.json({ success: false, error: "SERVER_ERROR" }, { status: 500 })
  }
}
