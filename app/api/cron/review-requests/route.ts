import { NextRequest, NextResponse } from "next/server"
import { getSupabase } from "@/lib/services/supabase"
import { raiseAlert } from "@/lib/services/securityAlert"
import { safeEqualSecret } from "@/lib/utils/secretCompare"
import { sendReviewRequests } from "@/lib/services/reviewRequest"

// Envoie l'email « ¿Cómo te fue? » (et l'unique relance) — voir
// lib/services/reviewRequest.ts. Déclenché par vercel.json à 14 h UTC (9 h à
// Bogotá, sans heure d'été) ; protégé par CRON_SECRET comme complete-bookings.
export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization")
    const bearer = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null
    if (!safeEqualSecret(bearer, process.env.CRON_SECRET)) {
      await raiseAlert(getSupabase(), req, "bad_internal_secret", { target: "/api/cron/review-requests" })
      return NextResponse.json({ success: false, error: "UNAUTHORIZED" }, { status: 401 })
    }

    const { sent, reminders } = await sendReviewRequests(getSupabase())
    return NextResponse.json({ success: true, sent, reminders })
  } catch (error) {
    console.error("CRON REVIEW REQUESTS ERROR:", error)
    return NextResponse.json({ success: false, error: "SERVER_ERROR" }, { status: 500 })
  }
}
