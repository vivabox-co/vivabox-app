import crypto from "crypto"

// Même compte Wompi que le site vitrine (repo séparé, voir
// Web Site\vivabox\src\services\wompi.ts — logique dupliquée ici car les
// deux apps ne partagent pas de package). Toute modification de ce fichier
// doit rester cohérente avec l'original côté site vitrine.
function getWompiApiBase(publicKey: string): string {
  return publicKey.startsWith("pub_prod_")
    ? "https://production.wompi.co/v1"
    : "https://sandbox.wompi.co/v1"
}

// Le paiement en ligne du supplément n'est proposé que s'il peut vraiment
// encaisser : les deux clés présentes et, en production, une clé de
// production (une clé de test accepterait un paiement fictif). Sinon l'écran
// et l'e-mail annoncent que l'équipe contactera la personne.
export function isOnlinePaymentAvailable(): boolean {
  const key = process.env.NEXT_PUBLIC_WOMPI_PUBLIC_KEY
  if (!key || !process.env.WOMPI_INTEGRITY_SECRET) return false
  return process.env.VERCEL_ENV !== "production" || key.startsWith("pub_prod_")
}

export function getWompiPublicKey(): string {
  const key = process.env.NEXT_PUBLIC_WOMPI_PUBLIC_KEY
  if (!key) throw new Error("NEXT_PUBLIC_WOMPI_PUBLIC_KEY no configurada")
  return key
}

// Firma de integridad del Widget Checkout — sha256(reference + amountInCents + currency + secret).
// https://docs.wompi.co/docs/colombia/widget-checkout-web/
export function computeIntegritySignature(params: {
  reference: string
  amountInCents: number
  currency: string
}): string {
  const secret = process.env.WOMPI_INTEGRITY_SECRET
  if (!secret) throw new Error("WOMPI_INTEGRITY_SECRET no configurada")

  const raw = `${params.reference}${params.amountInCents}${params.currency}${secret}`
  return crypto.createHash("sha256").update(raw).digest("hex")
}

export type WompiTransaction = {
  id: string
  reference: string
  status: "APPROVED" | "DECLINED" | "VOIDED" | "ERROR" | "PENDING"
  amount_in_cents: number
  currency: string
}

// Lectura pública — no requiere autenticación (el id de transacción es un
// UUID no adivinable). https://docs.wompi.co/docs/colombia/transacciones/
export async function fetchWompiTransaction(
  transactionId: string,
  publicKey: string
): Promise<WompiTransaction | null> {
  const base = getWompiApiBase(publicKey)

  const res = await fetch(`${base}/transactions/${encodeURIComponent(transactionId)}`, {
    headers: { Authorization: `Bearer ${publicKey}` },
    cache: "no-store",
  })

  if (!res.ok) return null

  const body = await res.json()
  return body?.data ?? null
}
