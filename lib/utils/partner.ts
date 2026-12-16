// Deux mémoires : le lien ou QR /activar/<slug> décide des logos avant la
// saisie du code (onglet en cours) ; ensuite c'est le code activé qui dit
// quelle entreprise afficher sur /mapa et /lista (appareil).
import { getPartner, type Partner } from "@/lib/constants/partners"

const KEY = "vb_partner"
// Parcours d'activation en cours dans cet onglet : posé par /activar/<slug>,
// effacé par /activar. Décide des logos de /activar/datos.
const FLOW_KEY = "vb_partner_flow"

export function rememberPartner(slug: string) {
  try {
    sessionStorage.setItem(FLOW_KEY, slug)
  } catch {
    // Stockage indisponible (navigation privée) : pas de co-branding ensuite.
  }
}

/** Réponse de l'activation : slug, null (aucun partenaire) ou undefined (inconnu). */
export function setCodePartner(slug: string | null | undefined) {
  if (slug === undefined) return
  try {
    if (slug) localStorage.setItem(KEY, slug)
    else localStorage.removeItem(KEY)
  } catch {
    // Stockage indisponible : pas de co-branding sur mapa/lista.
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
