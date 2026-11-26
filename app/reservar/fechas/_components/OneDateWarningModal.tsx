"use client"

import { CalendarPlus } from "lucide-react"
import { warnOverlay, warnModal, warnIconWrap, warnTitle, warnBody, warnPrimaryBtn, warnSecondaryBtn } from "./styles"

/* ---------- POPUP "1 SOLA FECHA" ---------- */

export function OneDateWarningModal({
  categoryColor,
  onAddMore,
  onContinueAnyway,
  onClose,
}: {
  categoryColor: string
  onAddMore: () => void
  onContinueAnyway: () => void
  onClose: () => void
}) {
  return (
    <div style={warnOverlay} onClick={onClose}>
      <div style={warnModal} onClick={(e) => e.stopPropagation()}>
        <div style={{ ...warnIconWrap, background: `${categoryColor}1A`, color: categoryColor }}>
          <CalendarPlus size={22} />
        </div>

        <h3 style={warnTitle}>¿Solo una fecha?</h3>
        <p style={warnBody}>
          Con una sola opción, si el prestador no tiene disponibilidad ese día tendremos que
          volver a contactarte. Elegir 2 o 3 fechas nos ayuda a confirmar tu reserva más rápido.
        </p>

        <button onClick={onAddMore} className="vb-btn-primary" style={warnPrimaryBtn}>
          Elegir más fechas
        </button>
        <button onClick={onContinueAnyway} style={warnSecondaryBtn}>
          Continuar con 1 fecha
        </button>
      </div>
    </div>
  )
}
