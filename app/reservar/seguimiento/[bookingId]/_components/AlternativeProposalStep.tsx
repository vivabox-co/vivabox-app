"use client"

import { formatLocalDate } from "@/lib/utils/formatLocalDate"
import { formatApproxHour } from "@/lib/utils/formatApproxHour"
import { proposedCard, proposedLabel, proposedDate, proposedWhen, stepQuestion, stepPrimaryBtn, stepSecondaryBtn } from "./styles"

// Contenu de l'étape active "Nueva fecha propuesta" de BookingTimeline
// (passé via `activeContent`, voir plus bas) : la proposition et la
// décision vivent entièrement dans cette étape plutôt que dans un bloc à
// part, pour que la timeline reste la seule source d'information sur l'état
// de la réservation. Prend un seul `proposal` aujourd'hui ; passer un
// tableau de plusieurs propositions plus tard n'impose aucun changement à
// BookingTimeline, seulement à ce composant.
export function AlternativeProposalStep({
  proposal,
  onAccept,
  onReject,
  pending,
  error,
}: {
  proposal: { date: string | null; moment: string | null; hour: string | null }
  onAccept: () => void
  onReject: () => void
  pending: boolean
  error: string | null
}) {
  if (!proposal.date) return null
  const dateLabel = formatLocalDate(proposal.date, { weekday: "long", day: "numeric", month: "long" })
  // "alrededor de las" plutôt qu'un "~" technique, et arrondi à l'heure
  // pleine (voir formatApproxHour) : la disponibilité reste approximative,
  // pas besoin de la déguiser en heure précise ("07:39").
  const approxHour = proposal.hour ? formatApproxHour(proposal.hour) : null
  const whenLabel = [proposal.moment, approxHour ? `alrededor de las ${approxHour}` : null].filter(Boolean).join(" · ")

  return (
    <div>
      <div style={proposedCard}>
        <div style={proposedLabel}>Nueva fecha</div>
        <div style={proposedDate}>{dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1)}</div>
        {whenLabel && <div style={proposedWhen}>{whenLabel}</div>}
      </div>

      <p style={stepQuestion}>¿Te funciona esta fecha?</p>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button className="vb-btn-primary" onClick={onAccept} disabled={pending} style={stepPrimaryBtn(pending)}>
          Sí, me funciona
        </button>
        <button className="vb-btn-primary" onClick={onReject} disabled={pending} style={stepSecondaryBtn(pending)}>
          Prefiero otra fecha
        </button>
      </div>

      {error && (
        <p style={{ marginTop: 10, fontSize: 13, color: "#B42318" }}>{error}</p>
      )}
    </div>
  )
}
