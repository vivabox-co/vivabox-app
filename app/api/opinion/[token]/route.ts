import { NextRequest, NextResponse } from "next/server"
import { getSupabase } from "@/lib/services/supabase"
import { checkRateLimit, getClientIp } from "@/lib/utils/rateLimit"
import { lookupReviewToken } from "@/lib/services/reviewLink"
import { submitReview, REVIEW_COLUMNS } from "@/lib/services/reviewSubmit"
import { loadPublishedExperiences } from "@/lib/services/experienceCatalog"
import { firstName } from "@/lib/services/beneficiaryEmail"
import { reportServerError } from "@/lib/services/errorAlert"

// Routes publiques (voir proxy.ts) : pas de session, le jeton du lien reçu par
// email / WhatsApp EST l'autorisation, et il ne vaut que pour l'avis d'UNE
// réservation. Les écritures passent par submitReview, comme la route avec
// session (/api/booking/[bookingId]/review).

const RATE_LIMIT_MAX = 60
const RATE_LIMIT_WINDOW_MINUTES = 15

const ERROR_STATUS: Record<string, number> = { INVALID_LINK: 404, EXPIRED: 410, SERVER_ERROR: 500 }

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params
    const supabase = getSupabase()

    const allowed = await checkRateLimit(supabase, `ip:${getClientIp(req)}`, "review_link", RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MINUTES)
    if (!allowed) return NextResponse.json({ success: false, error: "TOO_MANY_ATTEMPTS" }, { status: 429 })

    const lookup = await lookupReviewToken(supabase, token)
    if (!lookup.ok) {
      return NextResponse.json({ success: false, error: lookup.error }, { status: ERROR_STATUS[lookup.error] })
    }
    const { booking } = lookup

    // L'expérience n'est pas encore terminée : rien à noter pour l'instant.
    if (booking.status !== "completed") {
      return NextResponse.json({ success: false, error: "NOT_READY" }, { status: 409 })
    }

    const { data: review } = await supabase
      .from("booking_reviews")
      .select(REVIEW_COLUMNS)
      .eq("booking_id", booking.id)
      .maybeSingle()

    let experienceTitle = ""
    try {
      const experiences = await loadPublishedExperiences()
      experienceTitle = experiences.find((e) => e.id === booking.experience_code)?.title ?? ""
    } catch (snapshotError) {
      console.error("REVIEW LINK EXPERIENCE ERROR:", snapshotError)
    }

    return NextResponse.json({
      success: true,
      data: {
        experienceTitle,
        firstName: firstName(lookup.beneficiaryName),
        reviewed: Boolean(review),
      },
    })
  } catch (error) {
    reportServerError(req, "REVIEW LINK GET ERROR", error)
    return NextResponse.json({ success: false, error: "SERVER_ERROR" }, { status: 500 })
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params
    const supabase = getSupabase()

    const allowed = await checkRateLimit(supabase, `ip:${getClientIp(req)}`, "review_link", RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MINUTES)
    if (!allowed) return NextResponse.json({ success: false, error: "TOO_MANY_ATTEMPTS" }, { status: 429 })

    const lookup = await lookupReviewToken(supabase, token)
    if (!lookup.ok) {
      return NextResponse.json({ success: false, error: lookup.error }, { status: ERROR_STATUS[lookup.error] })
    }

    const result = await submitReview(supabase, lookup.booking, await req.json().catch(() => null))
    // La réponse ne renvoie que l'avis lui-même (colonnes de l'avis).
    return NextResponse.json(result.body, result.status ? { status: result.status } : undefined)
  } catch (error) {
    reportServerError(req, "REVIEW LINK POST ERROR", error)
    return NextResponse.json({ success: false, error: "SERVER_ERROR" }, { status: 500 })
  }
}
