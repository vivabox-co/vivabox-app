import { Experience, Temperature } from "@/lib/data/types"

const ORDER: Temperature[] = ["frio", "templado", "calido"]

// Vide tant que le catalogue ne renseigne aucune température : le tiroir
// masque alors la section.
export function buildTemperatureFilters(experiences: Experience[]): Temperature[] {
  const present = new Set(experiences.map(e => e.temperature).filter(Boolean))
  return ORDER.filter(t => present.has(t))
}
