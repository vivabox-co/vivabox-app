// Message écrit d'avance par le bouton « Recibir mis avisos por WhatsApp ».
// Raoul le reconnaît et retrouve la réservation avec la référence (8 premiers
// caractères de l'id, celle affichée sur le suivi) : ne pas changer la forme
// « Referencia XXXXXXXX. » sans le prévenir.
export function avisosMessage(bookingId: string, experienceTitle: string): string {
  const title = experienceTitle.trim()
  return `Hola. Quiero recibir por WhatsApp los avisos de mi reserva${title ? `: ${title}` : ""}. Referencia ${bookingId.slice(0, 8).toUpperCase()}.`
}
