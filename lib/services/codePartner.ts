import type { getSupabase } from "@/lib/services/supabase"

// Domaine email de l'acheteur -> slug de l'entreprise partenaire
// (voir lib/constants/partners.ts).
const PARTNER_BY_BUYER_DOMAIN: Record<string, string> = {
  "somosorion.com": "orion",
  "ignia.com": "ignia",
}

export function partnerSlugForBuyerEmail(email: string | null | undefined): string | null {
  const domain = email?.trim().toLowerCase().split("@").pop()
  if (!domain || !Object.hasOwn(PARTNER_BY_BUYER_DOMAIN, domain)) return null
  return PARTNER_BY_BUYER_DOMAIN[domain]
}

/**
 * Entreprise qui a acheté ce code. `null` : code sans partenaire.
 * `undefined` : lecture impossible, l'appareil garde ce qu'il savait.
 * Ne lève jamais : un logo ne doit pas faire échouer une activation.
 */
export async function getCodePartner(
  supabase: ReturnType<typeof getSupabase>,
  normalizedCode: string
): Promise<string | null | undefined> {
  try {
    const { data: code, error: codeError } = await supabase
      .from("activation_codes")
      .select("venta_id")
      .eq("code_normalized", normalizedCode)
      .maybeSingle()
    if (codeError || !code) return undefined
    if (!code.venta_id) return null

    const { data: venta, error: ventaError } = await supabase
      .from("ventas")
      .select("buyer_email")
      .eq("id", code.venta_id)
      .maybeSingle()
    if (ventaError || !venta) return undefined
    return partnerSlugForBuyerEmail(venta.buyer_email)
  } catch {
    return undefined
  }
}
