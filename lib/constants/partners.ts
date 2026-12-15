// Marques partenaires pour le co-branding de l'écran d'accueil d'activation
// (/activar/<slug>). Pour ajouter une entreprise : une entrée ici + son logo
// dans public/logo/partners/. Avec un miniLogo, il alterne en plus avec le
// logo Vivabox sur /mapa et /lista (voir LogoQuizButton).
export type Partner = {
  slug: string
  name: string
  logo: string
  // Taille réelle du fichier logo (ratio réservé par next/image).
  logoWidth: number
  logoHeight: number
  miniLogo?: string
  // Logo sur fond blanc opaque : à fondre dans l'image de fond (multiply).
  whiteBackground?: boolean
  // Réglages de la rangée « logo × Vivabox » quand les tailles par défaut ne
  // s'équilibrent pas. vivaboxShift rapproche le cadeau du « × » : son nœud
  // déborde de la boîte, qui paraît sinon trop éloignée.
  row?: { logoHeight: number; vivaboxHeight: number; vivaboxShift: number }
  intro: string
  main: { before: string; accent: string; after: string }
  description: string
}

export const PARTNERS: Record<string, Partner> = {
  ignia: {
    slug: "ignia",
    name: "Ignia",
    logo: "/logo/partners/ignia.png",
    logoWidth: 640,
    logoHeight: 418,
    whiteBackground: true,
    intro: "Ignia te ofrece un regalo.",
    main: { before: "Ahora ", accent: "eliges tú", after: " la experiencia." },
    description: "Descubre las experiencias que Ignia y Vivabox tienen para ti.",
  },
  orion: {
    slug: "orion",
    name: "Orion",
    logo: "/logo/partners/orion.png",
    logoWidth: 1090,
    logoHeight: 434,
    miniLogo: "/logo/partners/orion-mini.png",
    row: { logoHeight: 56, vivaboxHeight: 74, vivaboxShift: -10 },
    intro: "Orion te ofrece un regalo.",
    main: { before: "Ahora ", accent: "eliges tú", after: " la experiencia." },
    description: "Descubre las experiencias que Orion y Vivabox tienen para ti.",
  },
}

export function getPartner(slug: string): Partner | null {
  return PARTNERS[slug.toLowerCase()] ?? null
}
