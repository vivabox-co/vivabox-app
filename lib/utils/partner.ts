// Mémorise sur l'appareil l'entreprise dont le bénéficiaire a ouvert la page
// d'activation (/activar/<slug>), pour garder son logo sur /mapa et /lista.
import { getPartner, type Partner } from "@/lib/constants/partners"

const KEY = "vb_partner"

export function rememberPartner(slug: string) {
  try {
    localStorage.setItem(KEY, slug)
  } catch {
    // Stockage indisponible (navigation privée) : pas de co-branding ensuite.
  }
}

export function getRememberedPartner(): Partner | null {
  try {
    const slug = localStorage.getItem(KEY)
    return slug ? getPartner(slug) : null
  } catch {
    return null
  }
}
