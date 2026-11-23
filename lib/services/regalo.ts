import { getSupabase } from "@/lib/services/supabase"

export type Regalo = {
  id: string
  codeNormalized: string
  recipientName: string
  senderName: string
  quantity: number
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
    .select("status, expires_at")
    .eq("code_normalized", regalo.code_normalized)
    .maybeSingle()

  let status: Regalo["status"] = "unavailable"
  if (code?.status === "activated") status = "activated"
  else if (code?.status === "unused" && new Date(code.expires_at) > new Date()) status = "available"

  return {
    id: regalo.id,
    codeNormalized: regalo.code_normalized,
    recipientName: regalo.recipient_name,
    senderName: regalo.sender_name,
    quantity: regalo.quantity ?? 1,
    status,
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
