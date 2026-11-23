// Âge légal de la majorité (Colombie). En dessous, un adulte responsable doit
// accompagner l'activation et chaque réservation (voir lib/services/guardian.ts).
export const ADULT_AGE = 18

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

function todayInBogota(): { y: number; m: number; d: number } {
  const [y, m, d] = new Date()
    .toLocaleDateString("en-CA", { timeZone: "America/Bogota" })
    .split("-")
    .map(Number)
  return { y, m, d }
}

// Assemble JJ / MM / AAAA en "YYYY-MM-DD", ou null si la date n'existe pas
// (31/02), est dans le futur, ou est absurde (avant 1900).
export function toIsoBirthDate(day: string, month: string, year: string): string | null {
  if (!/^\d{1,2}$/.test(day) || !/^\d{1,2}$/.test(month) || !/^\d{4}$/.test(year)) return null
  return parseIsoBirthDate(`${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`)
}

// Valide une chaîne "YYYY-MM-DD" (renvoyée telle quelle si correcte) — utilisée
// aussi côté serveur, qui ne fait jamais confiance au format du client.
export function parseIsoBirthDate(value: unknown): string | null {
  if (typeof value !== "string") return null
  const match = ISO_DATE.exec(value)
  if (!match) return null

  const y = Number(match[1])
  const m = Number(match[2])
  const d = Number(match[3])
  if (y < 1900 || m < 1 || m > 12 || d < 1) return null

  // Date réelle ? (le Date JS "déborde" : 31/02 devient 03/03).
  const probe = new Date(Date.UTC(y, m - 1, d))
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== d) return null

  const today = todayInBogota()
  if (y > today.y || (y === today.y && (m > today.m || (m === today.m && d > today.d)))) return null

  return value
}

export function ageFromBirthDate(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number)
  const today = todayInBogota()
  let age = today.y - y
  if (today.m < m || (today.m === m && today.d < d)) age -= 1
  return age
}

export function isMinorBirthDate(iso: string): boolean {
  return ageFromBirthDate(iso) < ADULT_AGE
}
