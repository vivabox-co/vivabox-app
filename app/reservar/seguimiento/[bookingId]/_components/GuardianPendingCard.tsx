"use client"

import { useEffect, useState } from "react"
import { GUARDIAN_RESEND_COOLDOWN_MINUTES } from "@/lib/constants/guardian"
import { guardianEmailInput, guardianLinkBtn, paymentCard, paymentCardHeader, paymentCardLabel, paymentCardText, paymentCardBtn, paymentCardError } from "./styles"

// Réservation d'un bénéficiaire mineur en attente de l'adulte responsable
// (bookings.status = 'pending_guardian'). Remplace la timeline : tant que
// l'adulte n'a pas confirmé, rien n'avance côté lugar. Le lien expire (voir
// GUARDIAN_LINK_HOURS) ; renvoi possible, avec correction de l'email.
export function GuardianPendingCard({
  guardian,
  expiresAt,
  lastSentAt,
  onResend,
}: {
  guardian: { name: string; emailMasked: string } | null
  expiresAt: string | null
  lastSentAt: string | null
  onResend: (email?: string) => Promise<string | null>
}) {
  const [editing, setEditing] = useState(false)
  const [email, setEmail] = useState("")
  const [sending, setSending] = useState(false)
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [])

  const hoursLeft = expiresAt ? Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now) / 3_600_000)) : null
  const cooldownMs = lastSentAt ? new Date(lastSentAt).getTime() + GUARDIAN_RESEND_COOLDOWN_MINUTES * 60_000 - now : 0
  const cooling = cooldownMs > 0 && !editing

  async function submit() {
    if (sending) return
    setSending(true)
    setMessage(null)
    const error = await onResend(editing ? email.trim() : undefined)
    setSending(false)
    if (error) {
      setMessage({ kind: "error", text: error })
      return
    }
    setMessage({ kind: "ok", text: "Listo, enviamos un correo nuevo." })
    setEditing(false)
    setEmail("")
  }

  return (
    <div style={paymentCard}>
      <div style={paymentCardHeader}>
        <span style={paymentCardLabel}>Confirmación del adulto</span>
      </div>

      <p style={paymentCardText}>
        Le enviamos un correo a {guardian?.name ? `${guardian.name} (${guardian.emailMasked})` : "tu adulto responsable"}.
        Tu reserva queda guardada hasta que confirme
        {hoursLeft !== null ? hoursLeft > 0 ? `; el enlace vence en ${hoursLeft} h.` : "; el enlace está por vencer." : "."}
      </p>

      {editing && (
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Nuevo email del adulto"
          type="email"
          autoComplete="off"
          style={guardianEmailInput}
        />
      )}

      <button
        onClick={submit}
        disabled={sending || cooling || (editing && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))}
        className="vb-btn-primary"
        style={{ ...paymentCardBtn, opacity: sending || cooling ? 0.6 : 1 }}
      >
        {sending ? "Enviando..." : editing ? "Enviar a este email" : "Reenviar email"}
      </button>

      {cooling && (
        <p style={{ ...paymentCardText, fontSize: 12, margin: "8px 0 0" }}>
          Puedes reenviarlo en {Math.ceil(cooldownMs / 60_000)} min.
        </p>
      )}

      <button onClick={() => { setEditing((v) => !v); setMessage(null) }} style={guardianLinkBtn}>
        {editing ? "Cancelar" : "Cambiar el email del adulto"}
      </button>

      {message && (
        <p style={message.kind === "error" ? paymentCardError : { ...paymentCardText, fontSize: 13, margin: "8px 0 0" }}>
          {message.text}
        </p>
      )}
    </div>
  )
}
