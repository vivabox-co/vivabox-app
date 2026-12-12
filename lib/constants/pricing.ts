// Tarifa por persona adicional a una reserva. Depende de para cuántas
// personas es la experiencia en el regalo. Se guarda en
// bookings.extra_people_unit_price al crear la reserva (POST /api/booking),
// así un cambio de tarifa no afecta las reservas ya solicitadas.
export const EXTRA_PERSON_PRICE_SOLO_COP = 175000
export const EXTRA_PERSON_PRICE_DUO_COP = 90000

// Tope de seguridad para las fichas sin max_personas_extra.
const EXTRA_PEOPLE_HARD_LIMIT = 20

type PricedExperience = {
  format: string
  extraPeopleOption?: { allowed: boolean; maxExtraPeople?: number }
}

export function getBaseCapacity(exp: PricedExperience): number {
  return exp.format === "duo" || exp.format === "solo o duo" ? 2 : 1
}

export function getExtraPersonPrice(exp: PricedExperience): number {
  return getBaseCapacity(exp) === 2 ? EXTRA_PERSON_PRICE_DUO_COP : EXTRA_PERSON_PRICE_SOLO_COP
}

export function getMaxExtraPeople(exp: PricedExperience): number {
  const option = exp.extraPeopleOption
  if (!option?.allowed) return 0
  return Math.min(option.maxExtraPeople ?? EXTRA_PEOPLE_HARD_LIMIT, EXTRA_PEOPLE_HARD_LIMIT)
}

// Ramène un nombre demandé dans les limites de la fiche — le choix gardé en
// session peut venir d'une autre expérience.
export function clampExtraPeople(exp: PricedExperience, requested: number): number {
  if (!Number.isFinite(requested)) return 0
  return Math.min(Math.max(0, Math.trunc(requested)), getMaxExtraPeople(exp))
}
