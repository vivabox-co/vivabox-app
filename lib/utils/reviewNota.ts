// Réponse touchée dans l'email « ¿Cómo te fue? » : le lien porte `?nota=`, et
// la page /opinion la présélectionne SANS l'enregistrer (des antivirus mail
// ouvrent les liens ; la personne confirme d'un toucher). Les trois valeurs
// sont celles des pastilles de la fenêtre d'avis.

export const REVIEW_NOTAS = [5, 3, 1] as const
export type ReviewNota = (typeof REVIEW_NOTAS)[number]

export function parseReviewNota(search: string): ReviewNota | undefined {
  const raw = new URLSearchParams(search).get("nota")
  return REVIEW_NOTAS.find((n) => String(n) === raw)
}
