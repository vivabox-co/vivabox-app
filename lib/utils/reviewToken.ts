import { createHmac } from "node:crypto"
import { safeEqualSecret } from "./secretCompare"

// Jeton du lien d'avis « sans connexion » (email, relance, WhatsApp envoyé à
// la main). Sans état : HMAC-SHA256 de l'id de réservation, avec un préfixe
// de domaine pour qu'il ne serve qu'à ça (un jeton d'un autre lien — adulte,
// accompagnant — ne vaut rien ici et inversement). Il est déterministe : le
// même lien peut être recalculé à tout moment (email, relance, liste WhatsApp)
// sans rien stocker. L'expiration n'est PAS dans le jeton : elle se déduit de
// la date de l'expérience côté serveur (voir lib/services/reviewLink.ts).
// Sans secret configuré, tout est refusé.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// REVIEW_LINK_SECRET dédié si présent ; sinon dérivé de CRON_SECRET (déjà
// configuré sur Vercel, jamais exposé au client).
export function reviewLinkSecret(): string | null {
  return process.env.REVIEW_LINK_SECRET || process.env.CRON_SECRET || null
}

function sign(bookingId: string, secret: string | null): string | null {
  if (!secret) return null
  return createHmac("sha256", `review-link:${secret}`).update(bookingId).digest("base64url")
}

export function signReviewToken(bookingId: string, secret: string | null = reviewLinkSecret()): string | null {
  if (!UUID.test(bookingId)) return null
  const sig = sign(bookingId, secret)
  return sig ? `${bookingId}.${sig}` : null
}

// Renvoie l'id de réservation si la signature est valide, sinon null.
export function verifyReviewToken(token: string, secret: string | null = reviewLinkSecret()): string | null {
  if (!token || token.length > 120) return null
  const dot = token.indexOf(".")
  if (dot < 0) return null
  const bookingId = token.slice(0, dot)
  if (!UUID.test(bookingId)) return null
  return safeEqualSecret(token.slice(dot + 1), sign(bookingId, secret)) ? bookingId : null
}
