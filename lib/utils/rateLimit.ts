import type { SupabaseClient } from "@supabase/supabase-js"

// Enrobe la fonction Postgres check_rate_limit() (supabase/schema.sql, projet
// site vitrine) : compteur atomique, une ligne par (identifier, action).
//
// Par défaut "fail open" : un rate limiter cassé ne doit pas bloquer du trafic
// réel (alertes, lecture...). Les endpoints qui protègent contre le
// brute-force (activation, vérification de code) passent `failClosed: true` :
// si la vérification elle-même échoue, on refuse plutôt que de laisser passer
// un nombre illimité de tentatives (ces endpoints dépendent de toute façon de
// Supabase pour fonctionner).
export async function checkRateLimit(
  supabase: SupabaseClient,
  identifier: string,
  action: string,
  maxAttempts: number,
  windowMinutes: number,
  options: { failClosed?: boolean } = {}
): Promise<boolean> {
  const { data, error } = await supabase.rpc("check_rate_limit", {
    p_identifier: identifier,
    p_action: action,
    p_max_attempts: maxAttempts,
    p_window_minutes: windowMinutes,
  })

  if (error) {
    console.error("RATE LIMIT CHECK ERROR:", error)
    return !options.failClosed
  }

  return data === true
}

// Sur Vercel, ces en-têtes sont posés par la plateforme (pas falsifiables par
// le client) ; x-forwarded-for en dernier recours (hors Vercel, un client peut
// y mettre ce qu'il veut — la première valeur n'est alors pas fiable).
export function getClientIp(req: Request): string {
  const vercel = req.headers.get("x-vercel-forwarded-for")
  if (vercel) return vercel.split(",")[0].trim()
  const realIp = req.headers.get("x-real-ip")
  if (realIp) return realIp.trim()
  const forwarded = req.headers.get("x-forwarded-for")
  if (forwarded) return forwarded.split(",")[0].trim()
  return "unknown"
}
