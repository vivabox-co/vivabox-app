import { NextRequest, NextResponse } from "next/server"
import { getSupabase } from "@/lib/services/supabase"
import { hashSessionToken } from "@/lib/utils/sessionToken"
import { checkRateLimit, getClientIp } from "@/lib/utils/rateLimit"
import { loadPublishedExperiences } from "@/lib/services/experienceCatalog"
import { MENU_EDITABLE_STATUSES, parseMenuChoices, withMenuSummary } from "@/lib/constants/menus"
import type { GuestDetails } from "@/lib/constants/bookingFields"
import { reportServerError } from "@/lib/services/errorAlert"
import { lateMenus } from "@/lib/utils/lateMenus"
import { sendLateMenusEmail } from "@/lib/services/lateMenusEmail"
import { resolveSlotDisplay } from "@/lib/utils/bookingSlot"

// Changement de menus par le bénéficiaire lui-même (session vb_session), tant
// que le lieu n'a pas confirmé. Le nombre de personnes ne change pas ici.
// Exception : premier choix d'une réservation confirmée sans menus (lateMenus).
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
      .select("id, activation_code_id, experience_code, status, requested_date, message, guest_details")
      .eq("id", bookingId)
      .maybeSingle()

    if (bookingError) {
      reportServerError(req, "BOOKING MENUS FETCH ERROR", bookingError)
      return NextResponse.json({ success: false, error: "SERVER_ERROR" })
    }

    if (!booking || booking.activation_code_id !== session.activation_code_id) {
      return NextResponse.json({ success: false, error: "BOOKING_NOT_FOUND" })
    }

    const details = booking.guest_details as GuestDetails | null
    const experience = (await loadPublishedExperiences()).find((e) => e.id === booking.experience_code)
    const late = lateMenus(booking, !!experience?.menus?.length)

    if (!late && !MENU_EDITABLE_STATUSES.includes(booking.status)) {
      return NextResponse.json({ success: false, error: "INVALID_STATUS" })
    }

    const people = late ? late.people : details?.menus?.length
    const body = await req.json().catch(() => ({}))
    const choices = people && experience?.menus ? parseMenuChoices(experience.menus, body.menus, people) : null

    if (!choices) {
      return NextResponse.json({ success: false, error: "INVALID_MENUS" })
    }

    // Le filtre sur le statut évite d'écrire après une confirmation survenue
    // entre la lecture et l'écriture.
    const write = supabase
      .from("bookings")
      .update({
        guest_details: { ...details, menus: choices },
        message: withMenuSummary(booking.message ?? "", choices),
      })
      .eq("id", bookingId)
    // Choix tardif : une seule fois, même si deux envois se croisent.
    const { data: updated, error: updateError } = await (late
      ? write.eq("status", "confirmed").is("guest_details->menus", null)
      : write.in("status", MENU_EDITABLE_STATUSES)
    )
      .select("id")
      .maybeSingle()

    if (updateError) {
      reportServerError(req, "BOOKING MENUS UPDATE ERROR", updateError)
      return NextResponse.json({ success: false, error: "SERVER_ERROR" })
    }

    if (!updated) {
      return NextResponse.json({ success: false, error: "INVALID_STATUS" })
    }

    // Le choix est enregistré : un échec d'envoi est signalé à l'équipe, pas
    // renvoyé au bénéficiaire.
    if (late && experience) {
      try {
        const { data: code } = await supabase
          .from("activation_codes")
          .select("beneficiary_name, is_test")
          .eq("id", booking.activation_code_id)
          .maybeSingle<{ beneficiary_name: string | null; is_test: boolean | null }>()
        await sendLateMenusEmail({
          bookingId,
          experience: experience.title,
          provider: experience.providerName ?? "",
          date: late.date,
          time: resolveSlotDisplay(booking.message, booking.requested_date),
          beneficiary: code?.beneficiary_name ?? "",
          isTest: !!code?.is_test,
          choices,
        })
      } catch (emailError) {
        reportServerError(req, "BOOKING LATE MENUS EMAIL ERROR", emailError)
      }
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    reportServerError(req, "BOOKING MENUS ERROR", error)
    return NextResponse.json({ success: false, error: "SERVER_ERROR" }, { status: 500 })
  }
}
