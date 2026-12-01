// Validation du corps de POST /api/booking/[bookingId]/review.
// Tout est optionnel mais typé strictement : l'avis se remplit étape par étape
// (note → motifs → réservation Vivabox → commentaire), chaque envoi ne
// contient que ce qui vient d'être rempli. Voir docs/sql/booking_reviews.sql.

export const REVIEW_REASONS = ["atencion", "lugar", "actividad", "organizacion"] as const
export const VIVABOX_EASE = ["easy", "regular", "hard"] as const
export const MAX_COMMENT_LENGTH = 1000

export type ReviewReason = (typeof REVIEW_REASONS)[number]
export type VivaboxEase = (typeof VIVABOX_EASE)[number]

export type ReviewInput = {
  rating?: number
  reasons?: ReviewReason[]
  vivaboxEase?: VivaboxEase | null
  comment?: string | null
  wantsContact?: boolean
}

export type ParsedReviewInput = { ok: true; data: ReviewInput } | { ok: false }

export function parseReviewInput(body: unknown): ParsedReviewInput {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return { ok: false }
  const raw = body as Record<string, unknown>
  const data: ReviewInput = {}

  if (raw.rating !== undefined) {
    if (typeof raw.rating !== "number" || !Number.isInteger(raw.rating) || raw.rating < 1 || raw.rating > 5) {
      return { ok: false }
    }
    data.rating = raw.rating
  }

  if (raw.reasons !== undefined) {
    if (!Array.isArray(raw.reasons)) return { ok: false }
    const known = new Set<string>(REVIEW_REASONS)
    const reasons: ReviewReason[] = []
    for (const r of raw.reasons) {
      if (typeof r !== "string" || !known.has(r)) return { ok: false }
      if (!reasons.includes(r as ReviewReason)) reasons.push(r as ReviewReason)
    }
    data.reasons = reasons
  }

  if (raw.vivaboxEase !== undefined) {
    if (raw.vivaboxEase !== null && !(VIVABOX_EASE as readonly unknown[]).includes(raw.vivaboxEase)) {
      return { ok: false }
    }
    data.vivaboxEase = raw.vivaboxEase as VivaboxEase | null
  }

  if (raw.comment !== undefined) {
    if (raw.comment !== null && typeof raw.comment !== "string") return { ok: false }
    const trimmed = typeof raw.comment === "string" ? raw.comment.trim().slice(0, MAX_COMMENT_LENGTH) : ""
    data.comment = trimmed || null
  }

  if (raw.wantsContact !== undefined) {
    if (typeof raw.wantsContact !== "boolean") return { ok: false }
    data.wantsContact = raw.wantsContact
  }

  if (Object.keys(data).length === 0) return { ok: false }
  return { ok: true, data }
}

// Note qui déclenche une alerte interne (1 ou 2 étoiles sur 5).
export function isLowRating(rating: number): boolean {
  return rating <= 2
}
