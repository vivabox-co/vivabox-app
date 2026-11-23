// Préfixe distinctif de la reference Wompi pour un paiement de "personas
// extra" : le webhook Wompi (site vitrine, même comercio — un seul events
// URL possible par comercio) s'en sert pour savoir qu'il doit finaliser un
// paiement sur `bookings` plutôt qu'une vente sur `ventas`. Voir
// Web Site\vivabox\src\app\api\checkout\webhook\wompi\route.ts.
export function buildSurplusReference(bookingId: string): string {
  return `booking-surplus-${bookingId}`
}
