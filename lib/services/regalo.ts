import { getSupabase } from "@/lib/services/supabase"

export type Regalo = {
  id: string
  codeNormalized: string
  recipientName: string
  senderName: string
  quantity: number
  // Mot de l acheteur, écrit après le paiement (Vivabox digitale). Vide sinon.
  message: string
  signature: string
  status: "available" | "activated" | "unavailable"
}

// Identifiants courts générés par scripts/crear-regalo.mjs : 8 caractères
// sans ambiguïté visuelle (pas de 0/o/1/l/i). On refuse tout le reste avant
// même d'interroger la base.
export const REGALO_ID_PATTERN = /^[a-hj-km-np-z2-9]{8}$/

export async function getRegalo(id: string): Promise<Regalo | null> {
  if (!REGALO_ID_PATTERN.test(id)) return null

  const supabase = getSupabase()
  const { data: regalo, error } = await supabase
    .from("regalos")
    .select("id, code_normalized, recipient_name, sender_name, quantity, revoked_at")
    .eq("id", id)
    .maybeSingle()

  if (error || !regalo || regalo.revoked_at) return null

  const { data: code } = await supabase
    .from("activation_codes")
    .select("status, expires_at, venta_id")
    .eq("code_normalized", regalo.code_normalized)
    .maybeSingle()

  const card = code?.venta_id ? await getCard(code.venta_id, regalo.id) : null

  let status: Regalo["status"] = "unavailable"
  if (code?.status === "activated") status = "activated"
  else if (code?.status === "unused" && new Date(code.expires_at) > new Date()) status = "available"

  return {
    id: regalo.id,
    codeNormalized: regalo.code_normalized,
    recipientName: card?.para || regalo.recipient_name,
    senderName: regalo.sender_name,
    quantity: regalo.quantity ?? 1,
    message: card?.message ?? "",
    signature: card?.signature ?? "",
    status,
  }
}

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "")

// Message et prénom d une Vivabox digitale, lus sur la vente. Avec plusieurs
// box, le n-ième lien (ids triés, comme sur le site) prend la n-ième carte.
// Best-effort : sans message, la page s affiche comme avant.
async function getCard(ventaId: string, regaloId: string) {
  try {
    const supabase = getSupabase()
    const { data: venta, error } = await supabase
      .from("ventas")
      .select("delivery_type, message_para, message_de, message_mensaje, message_cajas")
      .eq("id", ventaId)
      .maybeSingle()

    if (error || !venta || venta.delivery_type !== "digital") return null

    if (!Array.isArray(venta.message_cajas)) {
      return { para: text(venta.message_para), message: text(venta.message_mensaje), signature: text(venta.message_de) }
    }

    const { data: codes } = await supabase.from("activation_codes").select("code_normalized").eq("venta_id", ventaId)
    if (!codes?.length) return null

    const { data: regalos } = await supabase
      .from("regalos")
      .select("id")
      .in("code_normalized", codes.map((row) => row.code_normalized))
    const index = (regalos ?? []).map((row) => row.id as string).sort().indexOf(regaloId)
    const caja = venta.message_cajas[index]
    if (!caja) return null

    return { para: text(caja.para), message: text(caja.mensaje), signature: text(caja.de) }
  } catch (err) {
    console.error("REGALO MESSAGE ERROR:", err)
    return null
  }
}

// Best-effort : un échec de comptage ne doit jamais empêcher d'afficher le cadeau.
export async function recordRegaloView(id: string) {
  try {
    await getSupabase().rpc("regalo_record_view", { regalo_id: id })
  } catch (err) {
    console.error("REGALO VIEW ERROR:", err)
  }
}
