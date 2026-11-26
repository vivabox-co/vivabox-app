import { NextResponse } from "next/server"
import { getSupabase } from "@/lib/services/supabase"
import { raiseAlert } from "@/lib/services/securityAlert"

// Piège : le middleware réécrit ici les chemins de scanners (/.env, /wp-login.php,
// /api/admin... voir lib/utils/honeyPaths.ts). Après la réécriture, req.url
// garde le chemin d'origine, que raiseAlert journalise tel quel. Réponse
// volontairement banale — un 404 comme n'importe quelle page inexistante —
// pour ne rien apprendre à l'appelant.
async function trap(req: Request) {
  await raiseAlert(getSupabase(), req, "honey_route")
  return new NextResponse("Not Found", { status: 404 })
}

export const GET = trap
export const POST = trap
export const PUT = trap
export const PATCH = trap
export const DELETE = trap
export const HEAD = trap
export const OPTIONS = trap
