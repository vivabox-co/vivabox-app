import { NextRequest, NextResponse } from "next/server"
import { getSupabase } from "@/lib/services/supabase"
import { raiseAlert } from "@/lib/services/securityAlert"
import { runTeamAction, type TeamAction } from "@/lib/services/extraPayment"
import { hasInternalSecret } from "@/lib/utils/internalSecret"

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ACTIONS: TeamAction[] = ["link", "confirm", "reject", "extend", "remind", "set_people"]

// Actions de l'équipe sur le paiement des personnes en plus, appelées par
// Raoul (fonction raoul-reservas, qui vérifie d'abord que l'appelant est membre).
export async function POST(req: NextRequest) {
  if (!hasInternalSecret(req)) {
    await raiseAlert(getSupabase(), req, "bad_internal_secret", { target: "/api/internal/extra-payment" })
    return NextResponse.json({ ok: false, error: "UNAUTHORIZED" }, { status: 401 })
  }
  try {
    const body = await req.json().catch(() => ({}))
    if (typeof body.bookingId !== "string" || !UUID_RE.test(body.bookingId) || !ACTIONS.includes(body.action)) {
      return NextResponse.json({ ok: false, error: "requete_invalide" }, { status: 400 })
    }
    return NextResponse.json(await runTeamAction(getSupabase(), body.bookingId, body.action, body.people))
  } catch (error) {
    console.error("INTERNAL EXTRA PAYMENT ERROR:", error)
    return NextResponse.json({ ok: false, error: "echec" }, { status: 500 })
  }
}
