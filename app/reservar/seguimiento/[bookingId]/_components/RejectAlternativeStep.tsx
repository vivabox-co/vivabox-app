"use client"

import { stepQuestion, stepPrimaryBtn, stepSecondaryBtn, stepLinkBtn } from "./styles"

// Écran affiché quand le bénéficiaire refuse la date proposée : reste dans
// le MÊME dossier de réservation (pas d'annulation automatique). "Elegir
// otra experiencia" est volontairement en retrait (lien discret, pas un
// bouton) — c'est l'option ultime, pas le chemin normal.
export function RejectAlternativeStep({
  onKeepSearching,
  onTalkToVivabox,
  onChooseNew,
  pending,
  error,
}: {
  onKeepSearching: () => void
  onTalkToVivabox: () => void
  onChooseNew: () => void
  pending: boolean
  error: string | null
}) {
  return (
    <div>
      <p style={stepQuestion}>Esta fecha no te funciona.</p>
      <p style={{ margin: "-4px 0 14px", fontSize: 14, color: "#666", lineHeight: 1.4 }}>
        Seguimos buscando otra opción para tu experiencia.
      </p>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button className="vb-btn-primary" onClick={onKeepSearching} disabled={pending} style={stepPrimaryBtn(pending)}>
          Buscar otra fecha
        </button>
        <button className="vb-btn-primary" onClick={onTalkToVivabox} disabled={pending} style={stepSecondaryBtn(pending)}>
          Hablar con Vivabox
        </button>
      </div>

      <button
        onClick={onChooseNew}
        disabled={pending}
        style={{ ...stepLinkBtn(pending), marginTop: 12 }}
      >
        Elegir otra experiencia
      </button>

      {error && (
        <p style={{ marginTop: 10, fontSize: 13, color: "#B42318" }}>{error}</p>
      )}
    </div>
  )
}
