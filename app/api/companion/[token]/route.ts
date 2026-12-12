import { NextRequest, NextResponse } from "next/server"
import { getSupabase } from "@/lib/services/supabase"
import { checkRateLimit, getClientIp } from "@/lib/utils/rateLimit"
import { lookupCompanionToken, saveCompanion } from "@/lib/services/companionLink"
import { reportServerError } from "@/lib/services/errorAlert"

// Routes publiques (voir proxy.ts) : l'accompagnant n'a pas de session, le jeton
// du lien (HMAC, voir lib/services/companionLink.ts) est son autorisation.

const RATE_LIMIT_MAX = 20
const RATE_LIMIT_WINDOW_MINUTES = 15

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params
    const supabase = getSupabase()

    const allowed = await checkRateLimit(supabase, `ip:${getClientIp(req)}`, "companion", RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MINUTES)
    if (!allowed) return NextResponse.json({ success: false, error: "TOO_MANY_ATTEMPTS" }, { status: 429 })

    const lookup = await lookupCompanionToken(supabase, token)
    if (!lookup.found) return NextResponse.json({ success: false, error: "INVALID_LINK" }, { status: 404 })

    return NextResponse.json({
      success: true,
      data: {
        closed: lookup.closed,
        experienceTitle: lookup.experienceTitle,
        date: lookup.date,
        hasDocument: lookup.hasDocument,
        nombre: lookup.nombre,
        apellido: lookup.apellido,
      },
    })
  } catch (error) {
    reportServerError(req, "COMPANION GET ERROR", error)
    return NextResponse.json({ success: false, error: "SERVER_ERROR" }, { status: 500 })
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params
    const body = await req.json().catch(() => ({}))
    const supabase = getSupabase()

    const allowed = await checkRateLimit(supabase, `ip:${getClientIp(req)}`, "companion", RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MINUTES)
    if (!allowed) return NextResponse.json({ success: false, error: "TOO_MANY_ATTEMPTS" }, { status: 429 })

    const result = await saveCompanion(supabase, token, { consent: body?.consent, companion: body?.companion })
    if (!result.ok) {
      const status = result.error === "SERVER_ERROR" ? 500 : result.error === "INVALID_LINK" ? 404 : result.error === "CLOSED" ? 409 : 400
      return NextResponse.json({ success: false, error: result.error }, { status })
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    reportServerError(req, "COMPANION POST ERROR", error)
    return NextResponse.json({ success: false, error: "SERVER_ERROR" }, { status: 500 })
  }
}
