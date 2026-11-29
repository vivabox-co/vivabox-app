import { createHash, timingSafeEqual } from "node:crypto"

// Compare un secret reçu (header) au secret attendu (variable d'env) en temps
// constant, et REFUSE si le secret attendu n'est pas configuré : sans ça,
// `Bearer ${process.env.CRON_SECRET}` vaut "Bearer undefined" quand la variable
// manque, et n'importe qui peut s'authentifier en envoyant exactement ça.
// Les deux valeurs sont hachées pour avoir une longueur fixe (timingSafeEqual
// lève si les tailles diffèrent).
export function safeEqualSecret(received: string | null | undefined, expected: string | null | undefined): boolean {
  if (!expected || !received) return false
  const a = createHash("sha256").update(expected).digest()
  const b = createHash("sha256").update(received).digest()
  return timingSafeEqual(a, b)
}
