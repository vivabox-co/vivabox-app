import type { SupabaseClient } from "@supabase/supabase-js"

// Un faux code d'activation (table honey_codes, voir docs/sql/honey_codes.sql)
// n'est jamais imprimé dans une vraie boîte : le saisir veut dire que la
// personne vient d'ailleurs que d'une boîte (liste volée, énumération...).
// Appelé seulement quand le code n'existe pas dans activation_codes, donc
// aucun coût pour le trafic légitime.
//
// Échec de lecture = false : un piège qui plante ne doit jamais changer la
// réponse de la route (elle répondra INVALID comme pour tout code inconnu).
export async function isHoneyCode(supabase: SupabaseClient, normalizedCode: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("honey_codes")
    .select("code_normalized")
    .eq("code_normalized", normalizedCode)
    .maybeSingle()

  if (error) {
    console.error("HONEY CODE LOOKUP ERROR:", error)
    return false
  }
  return !!data
}
