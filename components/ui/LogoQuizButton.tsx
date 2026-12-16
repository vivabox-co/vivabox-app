"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"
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
 * Bénéficiaire d'une entreprise partenaire : son logo s'affiche en premier à
 * chaque arrivée sur la page, puis alterne en fondu avec celui de Vivabox, à
 * la même place et dans la même taille.
 */
export default function LogoQuizButton({ onOpen, width = 50, height = 50 }: Props) {
  const [logoBlinking, setLogoBlinking] = useState(false)
  const hasOpenedRef = useRef(false)
  const [partnerLogo, setPartnerLogo] = useState<{ src: string; name: string } | null>(null)
  const [showPartner, setShowPartner] = useState(false)
  // Rien d'affiché tant qu'on ne sait pas s'il y a un partenaire, et pas de
  // fondu avant la première alternance : sinon le cadeau apparaît puis fond.
  const [mounted, setMounted] = useState(false)
  const [animate, setAnimate] = useState(false)

  useLayoutEffect(() => {
    // Lu après montage, avant affichage : localStorage n'existe pas au rendu serveur.
    /* eslint-disable react-hooks/set-state-in-effect */
    setMounted(true)
    const partner = getRememberedPartner()
    if (!partner?.miniLogo) return

    setPartnerLogo({ src: partner.miniLogo, name: partner.name })
    setShowPartner(true)
    /* eslint-enable react-hooks/set-state-in-effect */
    const interval = setInterval(() => {
      setAnimate(true)
      setShowPartner(v => !v)
    }, PARTNER_SWAP_MS)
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
        className={animate ? "vb-logo-fade" : undefined}
        style={{ display: "flex", opacity: !mounted || showPartner ? 0 : 1 }}
      >
        <VivaboxLogo width={width} height={height} blinking={logoBlinking} />
      </span>
      {partnerLogo && (
        // eslint-disable-next-line @next/next/no-img-element -- petit logo décoratif, déjà à la bonne taille
        <img
          src={partnerLogo.src}
          alt={partnerLogo.name}
          className={animate ? "vb-logo-fade" : undefined}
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
