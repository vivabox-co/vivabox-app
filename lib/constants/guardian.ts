// Durée de validité du lien envoyé à l'adulte pour confirmer une réservation.
export const GUARDIAN_LINK_HOURS = 48

// Délai minimal entre deux envois du même email (renvoi depuis le suivi).
export const GUARDIAN_RESEND_COOLDOWN_MINUTES = 5

export type GuardianStatus = "not_required" | "pending" | "approved" | "declined" | "expired"
