import { NextRequest, NextResponse } from 'next/server'
import { getSupabase } from "@/lib/services/supabase"
import { hashSessionToken } from "@/lib/utils/sessionToken"
import { PUBLISHED_ESTADO } from "@/lib/services/catalog"

// Fenêtre « Nuevas experiencias » de /mapa : renvoie les codes des expériences
// ANNONCÉES (experiences.announced_at non nul) depuis la dernière fois que le
// bénéficiaire a fermé la fenêtre (activation_codes.last_seen_catalog_at —
// voir supabase/novedades.sql, à exécuter à la main comme les autres
// changements de schéma de ce projet).
// Publier une expérience ne déclenche rien : pour l'annoncer, renseigner
// announced_at (date du jour). Plusieurs expériences avec la même date
// apparaissent dans une seule fenêtre.
// Le client croise ces codes avec le catalogue qu'il a déjà chargé pour
// afficher titre / photo / ville.
//
// Dégradation volontaire : si la colonne n'existe pas encore (SQL pas exécuté)
// ou en cas d'erreur, on répond « aucune nouveauté » — jamais d'erreur visible
// pour le bénéficiaire.

async function resolveSession(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
                || req.cookies.get('vb_session')?.value
  if (!token) return null

  const supabase = getSupabase()
  const { data: session } = await supabase
    .from("activation_sessions")
    .select("activation_code_id, expires_at, revoked_at")
    .eq("token_hash", hashSessionToken(token))
    .maybeSingle()

  if (!session || session.revoked_at || new Date(session.expires_at) < new Date()) return null
  return { supabase, activationCodeId: session.activation_code_id as string }
}

export async function GET(req: NextRequest) {
  const empty = NextResponse.json({ success: true, data: [] })
  try {
    const resolved = await resolveSession(req)
    if (!resolved) return empty
    const { supabase, activationCodeId } = resolved

    const { data: code, error: codeError } = await supabase
      .from("activation_codes")
      .select("last_seen_catalog_at, activated_at, created_at")
      .eq("id", activationCodeId)
      .maybeSingle()

    if (codeError || !code) {
      if (codeError) console.warn("NOVEDADES CODE ERROR:", codeError.message)
      return empty
    }

    // Première visite avec cette fonctionnalité : on part de la date
    // d'activation, pour ne pas présenter tout le catalogue comme « nouveau ».
    const since = code.last_seen_catalog_at ?? code.activated_at ?? code.created_at
    if (!since) return empty

    const { data, error } = await supabase
      .from("experiences")
      .select("codigo_interno")
      .eq("estado", PUBLISHED_ESTADO)
      .gt("announced_at", since)
      .order("announced_at", { ascending: false })

    if (error) {
      console.warn("NOVEDADES EXPERIENCES ERROR:", error.message)
      return empty
    }

    return NextResponse.json({ success: true, data: (data ?? []).map(r => r.codigo_interno as string) })
  } catch (error) {
    console.error("NOVEDADES GET ERROR:", error)
    return empty
  }
}

// Appelé à la fermeture de la fenêtre (bouton, « Más tarde » ou fond flouté).
export async function POST(req: NextRequest) {
  try {
    const resolved = await resolveSession(req)
    if (!resolved) return NextResponse.json({ success: false, error: "INVALID_SESSION" })

    const { error } = await resolved.supabase
      .from("activation_codes")
      .update({ last_seen_catalog_at: new Date().toISOString() })
      .eq("id", resolved.activationCodeId)

    if (error) {
      console.error("NOVEDADES POST ERROR:", error)
      return NextResponse.json({ success: false, error: "SERVER_ERROR" })
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("NOVEDADES POST ERROR:", error)
    return NextResponse.json({ success: false, error: "SERVER_ERROR" }, { status: 500 })
  }
}
