import { formatLocalDate } from "@/lib/utils/formatLocalDate"

export const MAX_DATES = 3

// Pas encore de source de disponibilité par prestador/fecha (voir
// lib/data/types.ts::Experience — aucun champ horario) : ces créneaux restent
// génériques pour tout le catalogue, comme avant le retrait du picker
// d'horaire (voir historique de ce fichier). Le jour où une vraie dispo par
// prestador existe, c'est ce tableau qu'il faudra remplacer par une source
// dynamique.
export const ALL_HOURS = [
  "08:00", "09:00", "10:00", "11:00",
  "12:00", "13:00", "14:00", "15:00", "16:00",
  "17:00", "18:00", "19:00", "20:00",
]

// Pas de constante ES partagée pour les abréviations de jour dans le projet
// (DatePickerModal.tsx a le même souci et hardcode aussi localement) — Intl
// donne des résultats de casse/ponctuation qui varient selon l'environnement
// ICU, donc on fixe la liste ici plutôt que de dépendre de toLocaleDateString.
export const WEEKDAY_SHORT = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"]

export function formatDateChip(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number)
  const dateObj = new Date(y, m - 1, d)
  const weekday = WEEKDAY_SHORT[dateObj.getDay()]
  const monthShort = formatLocalDate(iso, { month: "short" })
  // L'année n'est affichée que si elle diffère de l'année en cours, pour ne
  // pas alourdir l'affichage sauf ambiguïté réelle (ex: fechas à cheval sur
  // un changement d'année).
  const yearSuffix = y !== new Date().getFullYear() ? ` ${y}` : ""
  return `${weekday} ${d} ${monthShort}${yearSuffix}`
}
