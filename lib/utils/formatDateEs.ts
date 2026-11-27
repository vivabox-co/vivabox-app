// "2026-11-28" -> "sábado, 28 de noviembre de 2026".
//
// Une date de réservation est un jour de calendrier ("YYYY-MM-DD"), sans
// heure ni fuseau : aucun fuseau ne doit donc intervenir. On la construit à
// minuit UTC ET on la formate en UTC, pour que le résultat soit identique
// quel que soit le fuseau du serveur (Vercel = UTC, poste de dev = Bogotá).
//
// Piège évité : `new Date("2026-11-28T00:00:00")` (sans "Z") est lu dans le
// fuseau du serveur ; formaté ensuite en America/Bogota (UTC-5) depuis un
// serveur UTC, il donnait la VEILLE ("viernes, 27") dans l'email de
// confirmation.
export function formatDateEs(dateStr: string | null): string {
  if (!dateStr) return ""
  const d = new Date(`${dateStr}T00:00:00Z`)
  if (isNaN(d.getTime())) return dateStr
  return d.toLocaleDateString("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  })
}
