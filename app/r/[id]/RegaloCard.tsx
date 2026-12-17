"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { CODE_PREFILL_KEY, NAME_PREFILL_KEY, splitName } from "@/lib/utils/regaloPrefill"
import { prefersReducedMotion } from "@/lib/utils/prefersReducedMotion"
import { DatosCardBody } from "@/app/activar/datos/_components/DatosCardBody"
import { formatCode } from "@/app/activar/datos/_components/CodigoInput"
import * as datos from "@/app/activar/datos/_components/styles"
import Carta, { type CartaData } from "./Carta"

// Mêmes durées que « Empezar » (components/activar/ActivarWelcome.tsx) : la
// roue reste visible carte immobile, puis la carte glisse.
const LOADING_PAUSE_MS = 180
const CARD_TRANSITION_MS = 500

const NOOP = () => {}

type Props = {
  id: string
  carta: CartaData | null
  vista: boolean
  code: string
  recipientName: string
  styles: Record<"container" | "bgImage" | "bgOverlay" | "card" | "button", React.CSSProperties>
  intro: React.ReactNode
  outro: React.ReactNode
}

// Carte cadeau et son bouton « Activar mi Vivabox », qui mène directement au
// formulaire, code et nom déjà remplis. Sans JavaScript ou sans
// sessionStorage, le href garde l'ancien parcours (/activar?code=…).
export default function RegaloCard({ id, carta, vista, code, recipientName, styles, intro, outro }: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const name = splitName(recipientName)

  useEffect(() => {
    router.prefetch("/activar/datos")
  }, [router])

  const handleClick = (e: React.MouseEvent) => {
    if (loading) {
      e.preventDefault()
      return
    }

    try {
      sessionStorage.setItem(CODE_PREFILL_KEY, code)
      sessionStorage.setItem(NAME_PREFILL_KEY, JSON.stringify(name))
    } catch {
      return
    }
    e.preventDefault()
    setLoading(true)

    if (prefersReducedMotion()) {
      router.push("/activar/datos")
      return
    }

    setTimeout(() => {
      setLeaving(true)
      setTimeout(() => router.push("/activar/datos"), CARD_TRANSITION_MS)
    }, LOADING_PAUSE_MS)
  }

  const regaloCard = (
    <div
      className="vb-activation-card-current"
      style={{
        ...styles.card,
        transform: leaving ? "translateX(-100vw)" : "translateX(0)",
      }}
    >
      {intro}

      <a
        href={`/activar?code=${encodeURIComponent(code)}`}
        onClick={handleClick}
        className="regalo-cta vb-btn-primary"
        style={{ ...styles.button, display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}
        aria-busy={loading}
      >
        {loading ? (
          <>
            <span className="vb-spinner-light" />
            Comenzando...
          </>
        ) : (
          "Activar mi Vivabox"
        )}
      </a>

      {outro}
    </div>
  )

  return (
    <div
      style={{
        ...styles.container,
        overflow: "hidden",
        "--vb-activation-duration": `${CARD_TRANSITION_MS}ms`,
      } as React.CSSProperties}
    >
      <div style={styles.bgImage} />
      <div style={styles.bgOverlay} />

      {/* Fond du formulaire (flouté) : apparaît en fondu pendant le glissement,
          pour que rien ne saute au changement de page. */}
      {leaving && (
        <div className="vb-regalo-fondo" aria-hidden="true">
          <div style={datos.bgImage} />
          <div style={datos.bgOverlay} />
        </div>
      )}

      {carta && !vista ? (
        <Carta id={id} carta={carta} vista={vista} cardStyle={styles.card}>
          {regaloCard}
        </Carta>
      ) : (
        regaloCard
      )}

      {/* Aperçu du formulaire, disposé comme sur /activar/datos, qui entre par
          la droite. */}
      {leaving && (
        <div className="vb-activation-card-next" style={{ position: "fixed", bottom: 0, zIndex: 2 }} aria-hidden="true">
          <div style={datos.centerWrap}>
            {/* eslint-disable-next-line @next/next/no-img-element -- SVG : next/image n'optimise pas les SVG */}
            <img src="/logo/LogoVivaboxSVG.svg" alt="" style={datos.logo} />
            <div style={{ width: "100%" }}>
              <DatosCardBody
                codigo={formatCode(code)}
                nombre={name.nombre}
                apellido={name.apellido}
                email=""
                aceptaTerminos={false}
                error=""
                loading={false}
                disabled
                codigoPrellenado
                onCodigoChange={NOOP}
                onNombreChange={NOOP}
                onApellidoChange={NOOP}
                onEmailChange={NOOP}
                onAceptaTerminosChange={NOOP}
                onSubmit={(e) => e.preventDefault()}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
