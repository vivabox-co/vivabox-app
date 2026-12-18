import { normalizeCode } from "./normalizeCode"

// Alphabet des codes d'activation (voir generateActivationCode côté site
// vitrine / vivabox-operativo) : sans 0, O, 1, I — ambigus à l'œil comme à l'OCR.
export const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

// Cherche un code « VIVA » + 8 caractères valides dans un texte lu par l'OCR
// (qui peut contenir du bruit avant/après). Renvoie "VIVAXXXXXXXX" ou null.
export function extractCode(text: string): string | null {
  const m = normalizeCode(text).match(new RegExp(`VIVA[${CODE_ALPHABET}]{8}`))
  return m ? m[0] : null
}
