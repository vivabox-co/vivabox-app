"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import { formatLocalDate } from "@/lib/utils/formatLocalDate"
import { reportError } from "@/lib/utils/reportError"

type Summary = {
  state: "not_required" | "pending" | "approved" | "declined" | "expired"
  beneficiaryName: string
  experienceTitle: string
  requestedDates: string[]
  extraPeople: number
  expiresAt: string | null
}

type Phase = "loading" | "invalid" | "ready" | "done-approved" | "done-declined" | "error"

// Page ouverte depuis l'email envoyé à l'adulte responsable d'un bénéficiaire
// mineur (voir lib/services/guardianEmail.ts). Sans session : le jeton du lien
// est l'autorisation. Un clic confirme ou refuse UNE réservation.
export default function AdultoPage() {
  const { token } = useParams() as { token: string }
  const [summary, setSummary] = useState<Summary | null>(null)
  const [phase, setPhase] = useState<Phase>("loading")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch(`/api/guardian/${token}`)
      .then((res) => res.json())
      .then((data) => {
        if (!data.success) {
          if (data.error === "SERVER_ERROR") reportError("Page de l'adulte responsable", data.error)
          setPhase(data.error === "TOO_MANY_ATTEMPTS" || data.error === "SERVER_ERROR" ? "error" : "invalid")
          return
        }
        setSummary(data.data)
        setPhase("ready")
      })
      .catch((err) => {
        reportError("Page de l'adulte responsable", "NETWORK_ERROR", { detail: err })
        setPhase("error")
      })
  }, [token])

  async function decide(decision: "approve" | "decline") {
    if (pending) return
    if (decision === "decline" && !window.confirm("¿Seguro que no autorizas esta reserva?")) return
    setPending(true)
    setError(null)
    try {
      const res = await fetch(`/api/guardian/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      })
      const data = await res.json()
      if (data.success) {
        setPhase(decision === "approve" ? "done-approved" : "done-declined")
      } else if (data.error === "EXPIRED" || data.error === "ALREADY_DECIDED") {
        // L'état réel a changé (expiré, ou déjà décidé depuis un autre appareil).
        const fresh = await fetch(`/api/guardian/${token}`).then((r) => r.json())
        if (fresh.success) setSummary(fresh.data)
      } else {
        reportError("Autorisation de l'adulte", data.error)
        setError("No pudimos registrar tu respuesta. Intenta de nuevo.")
      }
    } catch (err) {
      reportError("Autorisation de l'adulte", "NETWORK_ERROR", { detail: err })
      setError("Error de conexión. Intenta de nuevo.")
    } finally {
      setPending(false)
    }
  }

  const name = summary?.beneficiaryName || "Tu hijo/a"
  const first = name.split(" ")[0]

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

        {phase === "error" && (
          <>
            <h1 style={title}>No pudimos cargar la solicitud</h1>
            <p style={text}>Intenta de nuevo en unos minutos.</p>
          </>
        )}

        {phase === "done-approved" && (
          <>
            <h1 style={title}>¡Listo, gracias!</h1>
            <p style={text}>Confirmaste la reserva de {first}. Ya estamos coordinando con el lugar y le avisaremos por correo.</p>
          </>
        )}

        {phase === "done-declined" && (
          <>
            <h1 style={title}>Entendido</h1>
            <p style={text}>No autorizaste esta reserva. Avisamos a {first}; su código sigue activo para elegir otra experiencia.</p>
          </>
        )}

        {phase === "ready" && summary && summary.state === "pending" && (
          <>
            <p style={eyebrow}>CONFIRMACIÓN DE ADULTO RESPONSABLE</p>
            <h1 style={title}>{first} quiere reservar su experiencia</h1>
            <p style={text}>Revisa los datos. Si todo está bien, confirma para que podamos coordinar con el lugar.</p>

            <div style={details}>
              <Row label="Experiencia" value={summary.experienceTitle} />
              {summary.requestedDates.length > 0 && (
                <Row
                  label={summary.requestedDates.length > 1 ? "Fechas propuestas" : "Fecha propuesta"}
                  value={summary.requestedDates
                    .map((d) => formatLocalDate(d, { weekday: "short", day: "numeric", month: "long" }))
                    .join(" · ")}
                />
              )}
              {summary.extraPeople > 0 && <Row label="Personas extra" value={String(summary.extraPeople)} />}
            </div>

            <button onClick={() => decide("approve")} disabled={pending} className="vb-btn-primary" style={primaryBtn(pending)}>
              Confirmo la reserva
            </button>
            <button onClick={() => decide("decline")} disabled={pending} style={linkBtn}>
              No autorizo
            </button>
            {error && <p style={errorText}>{error}</p>}
          </>
        )}

        {phase === "ready" && summary && summary.state === "approved" && (
          <>
            <h1 style={title}>Ya confirmaste esta reserva</h1>
            <p style={text}>Gracias. No necesitas hacer nada más.</p>
          </>
        )}

        {phase === "ready" && summary && summary.state === "declined" && (
          <>
            <h1 style={title}>Ya respondiste a esta solicitud</h1>
            <p style={text}>No autorizaste esta reserva. {first} puede elegir otra experiencia.</p>
          </>
        )}

        {phase === "ready" && summary && summary.state === "expired" && (
          <>
            <h1 style={title}>Este enlace venció</h1>
            <p style={text}>La solicitud de {first} expiró. Pídele que la envíe de nuevo desde la app y te llegará un correo nuevo.</p>
          </>
        )}
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div style={row}>
      <span style={rowLabel}>{label}</span>
      <span style={rowValue}>{value}</span>
    </div>
  )
}

const NAVY = "#152F40"
const GREY = "#6b7a86"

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
const eyebrow: React.CSSProperties = { fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", color: "#FE842F", margin: 0 }
const title: React.CSSProperties = { fontSize: 24, fontWeight: 700, lineHeight: 1.25, margin: "8px 0 10px" }
const text: React.CSSProperties = { fontSize: 14.5, color: GREY, lineHeight: 1.5, margin: "0 0 20px" }
const details: React.CSSProperties = {
  textAlign: "left",
  background: "rgba(255,255,255,0.9)",
  borderRadius: 16,
  padding: "6px 16px",
  margin: "0 0 20px",
}
const row: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: 16,
  padding: "10px 0",
  borderBottom: "1px solid rgba(0,0,0,0.06)",
}
const rowLabel: React.CSSProperties = { fontSize: 13, color: GREY, flexShrink: 0 }
const rowValue: React.CSSProperties = { fontSize: 14, fontWeight: 600, textAlign: "right" }
const primaryBtn = (disabled: boolean): React.CSSProperties => ({
  width: "100%",
  height: 54,
  borderRadius: 16,
  border: "none",
  background: NAVY,
  color: "#fff",
  fontSize: 16,
  fontWeight: 600,
  opacity: disabled ? 0.6 : 1,
})
const linkBtn: React.CSSProperties = {
  background: "none",
  border: "none",
  color: GREY,
  fontSize: 14,
  textDecoration: "underline",
  marginTop: 14,
  cursor: "pointer",
}
const errorText: React.CSSProperties = { color: "#B42318", fontSize: 13, marginTop: 12 }
