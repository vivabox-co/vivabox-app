"use client"

import { useEffect, useRef, useState } from "react"
import VivaboxLogo from "@/components/ui/VivaboxLogo"
import { getRememberedPartner } from "@/lib/utils/partner"

const PARTNER_SWAP_MS = 5000

type Props = {
  onOpen: () => void
  width?: number
  height?: number
}

/**
 * Bouton logo qui ouvre le quiz de recommandations, avec son nudge de
 * découvrabilité (blink des 4 couleurs toutes les 15s tant que non ouvert).
 * L'état/interval du blink vit ici (et pas dans la page) pour que son
 * re-render périodique reste isolé à ce bouton — sans ça, tout l'arbre de la
 * page (carte Leaflet, bottom sheet ouverte...) re-render toutes les 15s en
 * même temps, ce qui se traduisait par un flash visible sur la card ouverte.
 *
 * Bénéficiaire d'une entreprise partenaire : son logo alterne en fondu avec
 * celui de Vivabox, à la même place et dans la même taille.
 */
export default function LogoQuizButton({ onOpen, width = 50, height = 50 }: Props) {
  const [logoBlinking, setLogoBlinking] = useState(false)
  const hasOpenedRef = useRef(false)
  const [partnerLogo, setPartnerLogo] = useState<{ src: string; name: string } | null>(null)
  const [showPartner, setShowPartner] = useState(false)

  useEffect(() => {
    const partner = getRememberedPartner()
    if (!partner?.miniLogo) return

    // Lu après montage : localStorage n'existe pas au rendu serveur.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPartnerLogo({ src: partner.miniLogo, name: partner.name })
    const interval = setInterval(() => setShowPartner(v => !v), PARTNER_SWAP_MS)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    const interval = setInterval(() => {
      if (hasOpenedRef.current) return

      setLogoBlinking(true)
      setTimeout(() => setLogoBlinking(false), 2900)
    }, 15000)

    return () => clearInterval(interval)
  }, [])

  return (
    <button
      onClick={() => {
        hasOpenedRef.current = true
        onOpen()
      }}
      aria-label="Abrir recomendaciones Vivabox"
      style={{
        background: "transparent",
        border: "none",
        padding: 0,
        cursor: "pointer",
        position: "relative",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <span
        className="vb-logo-fade"
        style={{ display: "flex", opacity: showPartner ? 0 : 1 }}
      >
        <VivaboxLogo width={width} height={height} blinking={logoBlinking} />
      </span>
      {partnerLogo && (
        // eslint-disable-next-line @next/next/no-img-element -- petit logo décoratif, déjà à la bonne taille
        <img
          src={partnerLogo.src}
          alt={partnerLogo.name}
          className="vb-logo-fade"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "contain",
            opacity: showPartner ? 1 : 0,
          }}
        />
      )}
    </button>
  )
}
