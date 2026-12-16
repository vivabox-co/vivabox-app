// Mémorise sur l'appareil l'entreprise dont le bénéficiaire a ouvert la page
// d'activation (/activar/<slug>), pour garder son logo sur /mapa et /lista.
import { getPartner, type Partner } from "@/lib/constants/partners"

const KEY = "vb_partner"
// Parcours d'activation en cours dans cet onglet : posé par /activar/<slug>,
// effacé par /activar. Décide des logos de /activar/datos.
const FLOW_KEY = "vb_partner_flow"

export function rememberPartner(slug: string) {
  try {
    sessionStorage.setItem(FLOW_KEY, slug)
    localStorage.setItem(KEY, slug)
  } catch {
    // Stockage indisponible (navigation privée) : pas de co-branding ensuite.
  }
}

export function clearPartnerFlow() {
  try {
    sessionStorage.removeItem(FLOW_KEY)
  } catch {
    // Stockage indisponible : rien à effacer.
  }
}

export function getFlowPartner(): Partner | null {
  try {
    const slug = sessionStorage.getItem(FLOW_KEY)
    return slug ? getPartner(slug) : null
  } catch {
    return null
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
