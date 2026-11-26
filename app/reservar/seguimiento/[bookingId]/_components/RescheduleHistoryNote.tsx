"use client"

import { formatLocalDate } from "@/lib/utils/formatLocalDate"
import { Booking } from "@/lib/data/types/booking"
import { historyBox, historyTitle, historyRow, historyDate, historyArrow } from "./styles"

// Petite note transparente listant chaque "Solicitar cambio" fait depuis
// /ayuda (voir rescheduleHistory sur Booking) — sinon un changement de date
// n'apparaît nulle part une fois la nouvelle date en place, ni côté
// bénéficiaire ni côté équipe (qui lit la même donnée dans /pedidos, repo
// site vitrine). N'affiche que ce qui existe déjà, jamais masqué par
// hideDates : savoir qu'on a changé de date reste utile même en
// "searching_alternative"/"rejected".
export function RescheduleHistoryNote({ history }: { history: Booking["rescheduleHistory"] }) {
  if (!history.length) return null
  return (
    <div style={historyBox}>
      <div style={historyTitle}>Historial de cambios de fecha</div>
      {history.map((h) => (
        <div key={h.changedAt} style={historyRow}>
          <span style={historyDate}>
            {h.previousDate
              ? formatLocalDate(h.previousDate, { day: "numeric", month: "short" })
              : "Sin fecha previa"}
            {h.previousTimeLabel ? ` · ${h.previousTimeLabel}` : ""}
          </span>
          <span style={historyArrow}>→</span>
          <span style={historyDate}>
            {formatLocalDate(h.newDate, { day: "numeric", month: "short" })}
            {h.newTimeLabel ? ` · ${h.newTimeLabel}` : ""}
          </span>
        </div>
      ))}
    </div>
  )
}
