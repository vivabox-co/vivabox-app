// Validation du scan automatique : un code n'est accepté que lorsque N lectures
// IDENTIQUES se suivent (2 par défaut, comme dans Raoul). Une lecture vide
// (rien de reconnu, ou texte qui n'a pas la forme d'un code) remet le compteur
// à zéro : deux lectures séparées par du bruit ne comptent pas ensemble.
export function createScanConsensus(required = 2) {
  let last: string | null = null
  let streak = 0
  return {
    /** Ajoute une lecture ; renvoie le code confirmé, ou null si pas encore. */
    push(code: string | null): string | null {
      if (!code) { last = null; streak = 0; return null }
      streak = code === last ? streak + 1 : 1
      last = code
      return streak >= required ? code : null
    },
    reset() { last = null; streak = 0 },
  }
}
