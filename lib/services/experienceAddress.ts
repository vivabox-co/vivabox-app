import type { SupabaseClient } from "@supabase/supabase-js"

// Serveur uniquement. Best-effort : sans adresse, on confirme quand même.
export async function loadExperienceAddress(supabase: SupabaseClient, code: string): Promise<string | null> {
  try {
    const { data, error } = await supabase
      .from("experiences")
      .select("proveedor_direccion")
      .eq("codigo_interno", code)
      .maybeSingle<{ proveedor_direccion: string | null }>()
    if (error) {
      console.error("EXPERIENCE ADDRESS LOOKUP ERROR:", error)
      return null
    }
    return data?.proveedor_direccion ?? null
  } catch (error) {
    console.error("EXPERIENCE ADDRESS ERROR:", error)
    return null
  }
}
