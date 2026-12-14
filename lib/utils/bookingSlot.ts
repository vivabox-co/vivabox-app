import { formatApproxHour } from "./formatApproxHour"
import { formatLocalDate } from "./formatLocalDate"

// Le créneau d'une réservation vit dans `bookings.message`, segment
// "Horario: ...", sous plusieurs formes selon le parcours qui l'a écrit :
//
//  1. Demande initiale (app/reservar/fechas/confirmar, buildHorarioValue) :
//     "Sáb 28 nov.: 11:00; Vie 27 nov.: 17:00"  — une heure par date proposée.
//     "Sin hora preferida (flexible)"           — aucune heure choisie.
//  2. Reprogrammation / alternative acceptée (reschedule, respond-alternative) :
//     "Mañana (~09:00)" ou "Mañana"             — moment + heure indicative.
//  3. Confirmation par l'équipe (vivabox-operativo, confirmBooking) :
//     "11:00"                                   — heure exacte confirmée.
//
// Ce module est le SEUL endroit qui sait lire ces formes. Les emails, la page
// de suivi et le lien calendrier passent tous par resolveSlotDisplay() : plus
// jamais de regex dupliquée qui ressort les trois créneaux d'une demande
// multi-dates alors qu'une seule date a été confirmée.

const MONTH_KEYS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]

// "Sáb 28 nov.: 11:00" — jour abrégé, numéro, mois abrégé (point optionnel :
// selon le navigateur, es-CO rend "nov" ou "nov."), puis l'heure HH:MM.
const DATE_CHIP = /^\S+\s+(\d{1,2})\s+([A-Za-zÀ-ÿ]+)\.?\s*:\s*(\d{1,2}:\d{2})$/

function normalizeMonth(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .slice(0, 3)
}

const WEEKDAY_SHORT = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"]

// Valeur du segment "Horario: ..." pour une date et son heure, sous la forme 1
// ("Sáb 19 dic.: 15:30"). Jamais d'année : DATE_CHIP (ici et côté operativo)
// ne la reconnaît pas.
export function buildHorarioSegment(isoDate: string, hour: string): string {
  if (!hour) return "Sin hora preferida (flexible)"
  const [y, m, d] = isoDate.split("-").map(Number)
  const weekday = WEEKDAY_SHORT[new Date(y, m - 1, d).getDay()]
  return `${weekday} ${d} ${formatLocalDate(isoDate, { month: "short" })}: ${hour}`
}

// Valeur brute du segment "Horario: ..." (jusqu'au prochain " · "), ou null.
export function extractHorarioRaw(message: string | null): string | null {
  const match = message?.match(/Horario:\s*([^·]+)/)
  const raw = match ? match[1].trim() : ""
  return raw || null
}

// "17:00" -> "5:00 p. m." ; "11:30" -> "11:30 a. m." — heure exacte, sans
// l'arrondi de formatApproxHour (réservé aux heures indicatives).
export function formatExactHour(hour: string): string | null {
  const match = hour.match(/^(\d{1,2}):(\d{2})$/)
  if (!match) return null
  const h = Number(match[1])
  const minutes = match[2]
  if (h > 23 || Number(minutes) > 59) return null
  const period = h < 12 ? "a. m." : "p. m."
  const displayHour = h % 12 === 0 ? 12 : h % 12
  return `${displayHour}:${minutes} ${period}`
}

function legacyApproxLabel(raw: string): string {
  const hourMatch = raw.match(/\(~(\d{1,2}:\d{2})\)/)
  if (!hourMatch) return raw
  const approx = formatApproxHour(hourMatch[1])
  const label = raw.replace(/\s*\(~\d{1,2}:\d{2}\)/, "").trim()
  return approx ? `${label} · alrededor de las ${approx}` : label
}

// Horaire à afficher pour la date `isoDate` ("YYYY-MM-DD", typiquement la
// date confirmée). Retourne "" quand aucune heure n'est connue pour CETTE
// date — l'appelant n'affiche alors aucune ligne d'horaire plutôt que de
// deviner ou d'afficher l'horaire d'une autre date.
export function resolveSlotDisplay(message: string | null, isoDate: string | null): string {
  const raw = extractHorarioRaw(message)
  if (!raw) return ""

  // Forme 1b : le bénéficiaire n'a donné aucune heure.
  if (/^sin hora/i.test(raw)) return ""

  // Forme 1 : une heure par date proposée -> on garde celle de la date
  // confirmée, jamais les autres.
  const segments = raw.split(";").map((s) => s.trim()).filter(Boolean)
  const chips = segments.map((s) => s.match(DATE_CHIP))
  if (chips.length > 0 && chips.every((c): c is RegExpMatchArray => c !== null)) {
    const parts = isoDate?.split("-").map(Number)
    if (!parts || parts.length !== 3 || !parts[1] || !parts[2]) return ""
    const [, month, day] = parts
    const hit = chips.find((c) => Number(c[1]) === day && normalizeMonth(c[2]) === MONTH_KEYS[month - 1])
    return hit ? (formatExactHour(hit[3]) ?? "") : ""
  }

  // Forme 3 : heure exacte confirmée par l'équipe.
  if (/^\d{1,2}:\d{2}$/.test(raw)) return formatExactHour(raw) ?? ""

  // Forme 2 : moment + heure indicative.
  return legacyApproxLabel(raw)
}
