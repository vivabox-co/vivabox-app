import { NextRequest, NextResponse } from "next/server"
import { getSupabase } from "@/lib/services/supabase"
import { hashSessionToken } from "@/lib/utils/sessionToken"
import { checkRateLimit, getClientIp } from "@/lib/utils/rateLimit"
import { loadPublishedExperiences } from "@/lib/services/experienceCatalog"
import { MENU_EDITABLE_STATUSES, parseMenuChoices, withMenuSummary } from "@/lib/constants/menus"
import type { GuestDetails } from "@/lib/constants/bookingFields"
import { reportServerError } from "@/lib/services/errorAlert"

// Changement de menus par le bénéficiaire lui-même (session vb_session), tant
// que le lieu n'a pas confirmé. Le nombre de personnes ne change pas ici.
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ bookingId: string }> }
) {
  try {
    const { bookingId } = await params
    const token = req.headers.get("authorization")?.replace("Bearer ", "") || req.cookies.get("vb_session")?.value

    if (!token) {
      return NextResponse.json({ success: false, error: "NO_SESSION" }, { status: 401 })
    }

    const supabase = getSupabase()

    if (!(await checkRateLimit(supabase, `ip:${getClientIp(req)}`, "booking_menus", 30, 60))) {
      return NextResponse.json({ success: false, error: "TOO_MANY_ATTEMPTS" }, { status: 429 })
    }

    const { data: session, error: sessionError } = await supabase
      .from("activation_sessions")
      .select("activation_code_id, expires_at, revoked_at")
      .eq("token_hash", hashSessionToken(token))
      .maybeSingle()

    if (sessionError) {
      reportServerError(req, "BOOKING MENUS SESSION ERROR", sessionError)
      return NextResponse.json({ success: false, error: "SERVER_ERROR" })
    }

    if (!session || session.revoked_at || new Date(session.expires_at) < new Date()) {
      return NextResponse.json({ success: false, error: "INVALID_SESSION" })
    }

    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select("id, activation_code_id, experience_code, status, message, guest_details")
      .eq("id", bookingId)
      .maybeSingle()

    if (bookingError) {
      reportServerError(req, "BOOKING MENUS FETCH ERROR", bookingError)
      return NextResponse.json({ success: false, error: "SERVER_ERROR" })
    }

    if (!booking || booking.activation_code_id !== session.activation_code_id) {
      return NextResponse.json({ success: false, error: "BOOKING_NOT_FOUND" })
    }

    if (!MENU_EDITABLE_STATUSES.includes(booking.status)) {
      return NextResponse.json({ success: false, error: "INVALID_STATUS" })
    }

    const details = booking.guest_details as GuestDetails | null
    const people = details?.menus?.length
    const experience = (await loadPublishedExperiences()).find((e) => e.id === booking.experience_code)
    const body = await req.json().catch(() => ({}))
    const choices = people && experience?.menus ? parseMenuChoices(experience.menus, body.menus, people) : null

    if (!choices) {
      return NextResponse.json({ success: false, error: "INVALID_MENUS" })
    }

    // Le filtre sur le statut évite d'écrire après une confirmation survenue
    // entre la lecture et l'écriture.
    const { data: updated, error: updateError } = await supabase
      .from("bookings")
      .update({
        guest_details: { ...details, menus: choices },
        message: withMenuSummary(booking.message ?? "", choices),
      })
      .eq("id", bookingId)
      .in("status", MENU_EDITABLE_STATUSES)
      .select("id")
      .maybeSingle()

    if (updateError) {
      reportServerError(req, "BOOKING MENUS UPDATE ERROR", updateError)
      return NextResponse.json({ success: false, error: "SERVER_ERROR" })
    }

    if (!updated) {
      return NextResponse.json({ success: false, error: "INVALID_STATUS" })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    reportServerError(req, "BOOKING MENUS ERROR", error)
    return NextResponse.json({ success: false, error: "SERVER_ERROR" }, { status: 500 })
  }
}
