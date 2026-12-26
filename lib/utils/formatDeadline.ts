// « lunes 28 de diciembre, 4:30 p. m. » à l'heure de Bogotá.
export function formatDeadline(iso: string): string {
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ""
  const day = d.toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Bogota" }).replace(",", "")
  const time = d.toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "America/Bogota" })
  return `${day}, ${time}`
}
