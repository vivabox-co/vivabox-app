// Informations d'arrivée d'une réservation confirmée : adresse, liens de
// navigation et textes, partagées entre l'e-mail et la page de suivi.
// L'adresse n'est volontairement PAS dans Experience / /api/experiencias : elle
// ne sort qu'avec une réservation confirmée.

export type Place = {
  name: string
  address: string
  mapsUrl: string
  wazeUrl: string
}

export type InfoSection = { title: string; lines: string[] }

// Chez le bénéficiaire : l'adresse du prestataire n'est pas le lieu.
const AT_HOME = /a domicilio|sin salir de casa/i
// "Bogotá" ou un nom de ville seul ne permet pas d'arriver : on n'affiche rien.
const PRECISE = /\d|^\s*(vereda|v[ií]a|centro comercial)\b/i

export function buildPlace(providerName: string, address: string | null | undefined, experienceTitle: string): Place | null {
  const clean = (address ?? "").trim()
  if (!clean || !PRECISE.test(clean) || AT_HOME.test(experienceTitle)) return null
  const name = providerName.trim()
  const query = encodeURIComponent([name, clean].filter(Boolean).join(", "))
  return {
    name,
    address: clean,
    mapsUrl: `https://www.google.com/maps/search/?api=1&query=${query}`,
    wazeUrl: `https://waze.com/ul?q=${encodeURIComponent(clean)}&navigate=yes`,
  }
}

// Certaines fiches contiennent des listes à puces collées dans une seule case.
export function cleanLines(items: string[] | undefined, max = 8): string[] {
  return (items ?? [])
    .flatMap((item) => item.split(/\r?\n|·/))
    .map((line) => line.replace(/✔/g, "").trim())
    .filter(Boolean)
    .slice(0, max)
}

export function arrivalSections(input: {
  place: Place | null
  firstName: string
  category?: string
  includes?: string[]
  requirements?: string[]
  importantToKnow?: string[]
}): InfoSection[] {
  const arrival: string[] = []
  if (input.place) {
    // Un hébergement a une heure d'entrée, pas un rendez-vous.
    if (input.category !== "estancias") arrival.push("Llega 10 minutos antes.")
    arrival.push(
      input.firstName
        ? `Di que tienes una reserva Vivabox a nombre de ${input.firstName}.`
        : "Di que tienes una reserva Vivabox."
    )
  }
  return [
    { title: "Al llegar", lines: arrival },
    { title: "Qué incluye", lines: cleanLines(input.includes) },
    { title: "Para tener en cuenta", lines: cleanLines([...(input.requirements ?? []), ...(input.importantToKnow ?? [])]) },
  ].filter((section) => section.lines.length > 0)
}
