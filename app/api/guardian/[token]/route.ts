import { NextRequest, NextResponse } from "next/server"
import { getSupabase } from "@/lib/services/supabase"
import { checkRateLimit, getClientIp } from "@/lib/utils/rateLimit"
import { decideGuardianBooking, lookupGuardianToken } from "@/lib/services/guardian"
import { reportServerError } from "@/lib/services/errorAlert"

// Routes publiques (voir middleware) : l'adulte n'a pas de session, le jeton
// aléatoire du lien reçu par email EST son autorisation. Seul son hash est en
// base (bookings.guardian_token_hash).

const RATE_LIMIT_MAX = 30
const RATE_LIMIT_WINDOW_MINUTES = 15

// Résumé de la demande, pour la page /adulto/[token]. Ne renvoie que ce que
// l'adulte doit voir pour décider : jamais d'email ni de code d'activation.
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params
    const supabase = getSupabase()

    const allowed = await checkRateLimit(supabase, `ip:${getClientIp(req)}`, "guardian", RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MINUTES)
    if (!allowed) return NextResponse.json({ success: false, error: "TOO_MANY_ATTEMPTS" }, { status: 429 })

    const lookup = await lookupGuardianToken(supabase, token)
    if (!lookup.found) return NextResponse.json({ success: false, error: "INVALID_LINK" }, { status: 404 })

    return NextResponse.json({
      success: true,
      data: {
        state: lookup.state,
        beneficiaryName: lookup.beneficiaryName,
        experienceTitle: lookup.experienceTitle,
        requestedDates: lookup.requestedDates,
        extraPeople: lookup.extraPeople,
        expiresAt: lookup.expiresAt,
      },
    })
  } catch (error) {
    reportServerError(req, "GUARDIAN GET ERROR", error)
    return NextResponse.json({ success: false, error: "SERVER_ERROR" }, { status: 500 })
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params
    const body = await req.json().catch(() => ({}))
    const decision = body?.decision === "approve" ? "approved" : body?.decision === "decline" ? "declined" : null
    if (!decision) return NextResponse.json({ success: false, error: "INVALID_INPUT" }, { status: 400 })

    const supabase = getSupabase()
    const ip = getClientIp(req)

    const allowed = await checkRateLimit(supabase, `ip:${ip}`, "guardian", RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MINUTES)
    if (!allowed) return NextResponse.json({ success: false, error: "TOO_MANY_ATTEMPTS" }, { status: 429 })

    const result = await decideGuardianBooking(supabase, token, decision, ip)
    if (!result.ok) {
      return NextResponse.json({ success: false, error: result.error }, { status: result.error === "SERVER_ERROR" ? 500 : 409 })
    }

    return NextResponse.json({ success: true, decision })
  } catch (error) {
    reportServerError(req, "GUARDIAN POST ERROR", error)
    return NextResponse.json({ success: false, error: "SERVER_ERROR" }, { status: 500 })
  }
}
