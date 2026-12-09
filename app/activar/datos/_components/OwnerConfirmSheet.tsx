"use client"

import { useState } from "react"
import { btnActive, btnOutline, sheetOverlay, sheetPanel, sheetTitle, sheetText } from "./styles"

/* Question posée avant la première activation : le code reste au nom de la
   personne qui l'active, et une erreur se corrige à la main dans la base. */
export function OwnerConfirmSheet({ onConfirm, onClose }: { onConfirm: () => void; onClose: () => void }) {
  const [isGift, setIsGift] = useState(false)

  return (
    <div style={sheetOverlay} onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="owner-confirm-title" style={sheetPanel} onClick={(e) => e.stopPropagation()}>
        <h2 id="owner-confirm-title" style={sheetTitle}>
          {isGift ? "No lo actives todavía" : "¿La experiencia es para ti?"}
        </h2>
        <p style={sheetText}>
          {isGift
            ? "Entrégale la caja a esa persona para que lo active con sus propios datos."
            : "El código queda a tu nombre."}
        </p>

        {isGift ? (
          <button type="button" className="vb-btn-primary" style={btnActive} onClick={onClose}>
            Entendido
          </button>
        ) : (
          <>
            <button type="button" className="vb-btn-primary" style={btnActive} onClick={onConfirm}>
              Sí, es para mí
            </button>
            <button type="button" style={btnOutline} onClick={() => setIsGift(true)}>
              No, es un regalo
            </button>
          </>
        )}
      </div>
    </div>
  )
}
