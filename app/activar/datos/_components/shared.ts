export type BirthParts = { dia: string; mes: string; anio: string }
export const EMPTY_BIRTH: BirthParts = { dia: "", mes: "", anio: "" }
export const NOOP_CHANGE = () => {}
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Un peu plus douce pour le dernier saut (vers "Tu regalo está activo"),
// comme pour les autres transitions de ce flow (voir app/activar/page.tsx).
export const CARD_TRANSITION_MS = 600

export const CODE_PREFIX = "VIVA-"
export { CODE_PREFILL_KEY, NAME_PREFILL_KEY } from "@/lib/utils/regaloPrefill"
