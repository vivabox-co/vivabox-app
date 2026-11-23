// Même format que src/utils/formatPrice.ts côté site vitrine (repo séparé,
// pas de package partagé entre les deux) — à garder identique si ce fichier
// change là-bas.
export function formatPrice(price: number) {
  return price.toLocaleString("es-CO")
}
