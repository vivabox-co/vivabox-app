"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import { DocumentFields } from "@/components/reservar/GuestDetailsForm"
import { EMPTY_PERSON_DOCUMENT, type PersonDocument } from "@/lib/constants/bookingFields"
import { formatLocalDate } from "@/lib/utils/formatLocalDate"
import { reportError } from "@/lib/utils/reportError"

type Summary = {
  closed: boolean
  experienceTitle: string
  date: string | null
  hasDocument: boolean
  nombre: string
  apellido: string
}

type Phase = "loading" | "invalid" | "ready" | "done" | "error"

// Page ouverte depuis le lien du rappel J-1 : l'accompagnant (ou le titulaire
// pour lui) renseigne son document avant l'activité. Sans session : le jeton du
// lien est l'autorisation (voir lib/services/companionLink.ts). Toujours
// facultatif côté réservation — ce n'est qu'un gain de temps au check-in.
export default function AcompananteDocPage() {
  const { token } = useParams() as { token: string }
  const [summary, setSummary] = useState<Summary | null>(null)
  const [phase, setPhase] = useState<Phase>("loading")
  const [nombre, setNombre] = useState("")
  const [apellido, setApellido] = useState("")
  const [doc, setDoc] = useState<PersonDocument>({ ...EMPTY_PERSON_DOCUMENT })
  const [consent, setConsent] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch(`/api/companion/${token}`)
      .then((res) => res.json())
      .then((data) => {
        if (!data.success) {
          if (data.error === "SERVER_ERROR") reportError("Page de l'accompagnant", data.error)
          setPhase(data.error === "TOO_MANY_ATTEMPTS" || data.error === "SERVER_ERROR" ? "error" : "invalid")
          return
        }
        setSummary(data.data)
        setNombre(data.data.nombre)
        setApellido(data.data.apellido)
        setPhase("ready")
      })
      .catch((err) => {
        reportError("Page de l'accompagnant", "NETWORK_ERROR", { detail: err })
        setPhase("error")
      })
  }, [token])

  const canSubmit = doc.number.trim() !== "" && consent && !pending

  async function submit() {
    if (!canSubmit) return
    setPending(true)
    setError(null)
    try {
      const res = await fetch(`/api/companion/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ consent, companion: { nombre, apellido, document: doc } }),
      })
      const data = await res.json()
      if (!data.success && data.error !== "CLOSED") reportError("Document de l'accompagnant", data.error)
      if (data.success) setPhase("done")
      else if (data.error === "CLOSED") setSummary((s) => (s ? { ...s, closed: true } : s))
      else if (data.error === "TOO_MANY_ATTEMPTS") setError("Demasiados intentos. Espera unos minutos.")
      else setError("No pudimos guardar los datos. Revisa el formulario e intenta de nuevo.")
    } catch (err) {
      reportError("Document de l'accompagnant", "NETWORK_ERROR", { detail: err })
      setError("Error de conexión. Intenta de nuevo.")
    } finally {
      setPending(false)
    }
  }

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
            <p style={text}>
              Puede que ya no esté disponible. Si crees que es un error, responde el correo que recibiste y lo revisamos.
            </p>
          </>
        )}

        {phase === "error" && (
          <>
            <h1 style={title}>No pudimos cargar la página</h1>
            <p style={text}>Intenta de nuevo en unos minutos.</p>
          </>
        )}

        {phase === "done" && (
          <>
            <h1 style={title}>¡Listo, gracias!</h1>
            <p style={text}>
              Guardamos tu documento. El lugar ya lo tendrá para tu check-in
              {summary?.date ? ` del ${formatLocalDate(summary.date, { day: "numeric", month: "long" })}` : ""}.
            </p>
          </>
        )}

        {phase === "ready" && summary?.closed && (
          <>
            <h1 style={title}>Esta reserva ya no admite cambios</h1>
            <p style={text}>La actividad ya pasó o la reserva fue cancelada.</p>
          </>
        )}

        {phase === "ready" && summary && !summary.closed && (
          <>
            <p style={eyebrow}>CHECK-IN RÁPIDO</p>
            <h1 style={title}>Completa tu documento</h1>
            <p style={text}>
              Para tu experiencia &ldquo;{summary.experienceTitle}&rdquo;
              {summary.date ? ` el ${formatLocalDate(summary.date, { weekday: "long", day: "numeric", month: "long" })}` : ""}.
              Así evitas filas al llegar. Si no lo tienes a la mano, no pasa nada: la actividad se realiza igual.
            </p>
            {summary.hasDocument && (
              <p style={{ ...text, color: "#B45309" }}>
                Ya hay un documento registrado. Si lo envías de nuevo, reemplaza el anterior.
              </p>
            )}

            <div style={formBox}>
              <div style={nameRow}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <label style={fieldLabel}>Nombre</label>
                  <input value={nombre} onChange={(e) => setNombre(e.target.value)} style={input} autoComplete="off" />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <label style={fieldLabel}>Apellido</label>
                  <input value={apellido} onChange={(e) => setApellido(e.target.value)} style={input} autoComplete="off" />
                </div>
              </div>
              <div style={{ height: 12 }} />
              <DocumentFields doc={doc} onChange={setDoc} />
            </div>

            <label style={consentRow}>
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                style={{ marginTop: 2, accentColor: NAVY }}
              />
              <span>
                Autorizo el tratamiento de estos datos para la reserva, según la{" "}
                <a href="/legal/privacidad" target="_blank" rel="noreferrer" style={{ color: NAVY }}>
                  política de privacidad
                </a>{" "}
                (Ley 1581).
              </span>
            </label>

            <button onClick={submit} disabled={!canSubmit} className="vb-btn-primary" style={primaryBtn(!canSubmit)}>
              {pending ? "Guardando…" : "Guardar mi documento"}
            </button>
            {error && <p style={errorText}>{error}</p>}
          </>
        )}
      </div>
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
const formBox: React.CSSProperties = {
  textAlign: "left",
  background: "rgba(255,255,255,0.9)",
  borderRadius: 16,
  padding: "4px 16px 16px",
  margin: "0 0 16px",
}
const nameRow: React.CSSProperties = { display: "flex", gap: 10 }
const fieldLabel: React.CSSProperties = { display: "block", fontSize: 13, fontWeight: 600, color: "#555", margin: "12px 0 6px" }
const input: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "12px 14px",
  borderRadius: 12,
  border: "1px solid #ddd",
  fontSize: 15,
}
const consentRow: React.CSSProperties = {
  display: "flex",
  gap: 10,
  alignItems: "flex-start",
  textAlign: "left",
  margin: "0 0 18px",
  fontSize: 12.5,
  color: "#666",
  lineHeight: 1.45,
}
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
const errorText: React.CSSProperties = { color: "#B42318", fontSize: 13, marginTop: 12 }
