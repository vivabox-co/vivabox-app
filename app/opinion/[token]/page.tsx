"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import ReviewFlow, { saveReviewWithToken } from "@/components/review/ReviewFlow"

type Context = { experienceTitle: string; firstName: string; reviewed: boolean }
type Phase = "loading" | "ready" | "closed" | "reviewed" | "invalid" | "expired" | "not-ready" | "error"

// Page ouverte depuis l'email (ou le WhatsApp) « ¿Cómo te fue? ». Sans session :
// le jeton du lien est l'autorisation et ne vaut que pour l'avis d'UNE
// réservation (voir lib/services/reviewLink.ts). Elle rouvre la même fenêtre
// d'avis que sur la page de suivi.
export default function OpinionPage() {
  const { token } = useParams() as { token: string }
  const [ctx, setCtx] = useState<Context | null>(null)
  const [phase, setPhase] = useState<Phase>("loading")

  useEffect(() => {
    fetch(`/api/opinion/${encodeURIComponent(token)}`)
      .then(async (res) => ({ status: res.status, data: await res.json() }))
      .then(({ status, data }) => {
        if (data.success) {
          setCtx(data.data)
          setPhase(data.data.reviewed ? "reviewed" : "ready")
        } else if (status === 410) setPhase("expired")
        else if (status === 409) setPhase("not-ready")
        else if (status === 404) setPhase("invalid")
        else setPhase("error")
      })
      .catch(() => setPhase("error"))
  }, [token])

  return (
    <div style={container}>
      <div style={bgImage} />
      <div style={bgOverlay} />
      <div style={card}>
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG/icône : next/image n'optimise pas les SVG */}
        <img src="/logo/LogoVivaboxSVG.svg" alt="Vivabox" style={logo} />

        {phase === "loading" && <p style={text}>Cargando…</p>}

        {phase === "invalid" && (
          <>
            <h1 style={title}>Este enlace no es válido</h1>
            <p style={text}>Puede que ya no esté disponible. Si crees que es un error, responde el correo que recibiste y lo revisamos.</p>
          </>
        )}

        {phase === "expired" && (
          <>
            <h1 style={title}>Este enlace ya venció</h1>
            <p style={text}>Gracias por querer contarnos tu experiencia. Si quieres, escríbenos respondiendo el correo que recibiste.</p>
          </>
        )}

        {phase === "not-ready" && (
          <>
            <h1 style={title}>Aún no es momento</h1>
            <p style={text}>Podrás dejar tu opinión cuando hayas vivido tu experiencia.</p>
          </>
        )}

        {phase === "error" && (
          <>
            <h1 style={title}>No pudimos cargar la página</h1>
            <p style={text}>Intenta de nuevo en unos minutos.</p>
          </>
        )}

        {phase === "reviewed" && (
          <>
            <h1 style={title}>{ctx?.firstName ? `Gracias, ${ctx.firstName}` : "¡Gracias!"}</h1>
            <p style={text}>Ya recibimos tu opinión. Nos ayuda mucho a seguir mejorando.</p>
          </>
        )}

        {phase === "closed" && (
          <>
            <h1 style={title}>{ctx?.firstName ? `Gracias, ${ctx.firstName}` : "¡Gracias!"}</h1>
            <p style={text}>Puedes cerrar esta página.</p>
          </>
        )}
      </div>

      {phase === "ready" && ctx && (
        <ReviewFlow
          experienceTitle={ctx.experienceTitle}
          firstName={ctx.firstName || undefined}
          save={saveReviewWithToken(token)}
          onClose={() => setPhase("closed")}
        />
      )}
    </div>
  )
}

const NAVY = "#152F40"
const GREY = "#5b6b78"

const container: React.CSSProperties = {
  position: "relative",
  minHeight: "100dvh",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "32px 20px",
  boxSizing: "border-box",
}
const bgImage: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  backgroundImage: "url('/image/image_welcome.webp')",
  backgroundSize: "cover",
  backgroundPosition: "center",
  zIndex: 0,
}
const bgOverlay: React.CSSProperties = { position: "fixed", inset: 0, background: "rgba(255,255,255,0.25)", zIndex: 0 }
const card: React.CSSProperties = {
  position: "relative",
  zIndex: 1,
  width: "100%",
  maxWidth: 440,
  padding: "32px 24px",
  borderRadius: 26,
  background: "rgba(255,255,255,0.85)",
  boxShadow: "0 30px 80px rgba(0,0,0,0.12)",
  backdropFilter: "blur(14px)",
  WebkitBackdropFilter: "blur(14px)",
  color: NAVY,
  textAlign: "center",
}
const logo: React.CSSProperties = { height: 56, width: "auto", display: "block", margin: "0 auto 20px" }
const title: React.CSSProperties = { fontSize: 24, fontWeight: 700, lineHeight: 1.25, margin: "8px 0 10px" }
const text: React.CSSProperties = { fontSize: 14.5, color: GREY, lineHeight: 1.5, margin: "0 0 20px" }
