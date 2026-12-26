"use client"

import { ChevronDown, Clock } from "lucide-react"

type Props = {
  /** « HH:MM », ou "" pour « Sin preferencia ». */
  value: string
  options: string[]
  color: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onChange: (value: string) => void
  /** Menu au-dessus du bouton, pour une feuille collée en bas d'écran. */
  openUp?: boolean
}

export default function HourSelect({ value, options, color, open, onOpenChange, onChange, openUp }: Props) {
  function choose(next: string) {
    onChange(next)
    onOpenChange(false)
  }

  return (
    <>
      {open && <div style={hourMenuOverlay} onClick={() => onOpenChange(false)} />}

      <div style={{ ...hourFieldWrap, ...(open ? hourFieldWrapOpen : {}) }}>
        <button type="button" onClick={() => onOpenChange(!open)} style={{ ...hourTrigger, border: `1.5px solid ${color}` }}>
          <Clock size={16} />
          {value || "Elegir hora"}
          <ChevronDown size={14} />
        </button>

        {open && (
          <div style={{ ...hourMenuAnchor, ...(openUp ? { top: "auto", bottom: "calc(100% + 6px)" } : {}) }}>
            <div className="vb-hide-scrollbar" style={hourMenu}>
              <div style={{ ...hourMenuItem, ...(!value ? hourMenuItemActive : {}) }} onClick={() => choose("")}>
                Sin preferencia
              </div>
              {options.map((h) => (
                <div key={h} style={{ ...hourMenuItem, ...(value === h ? hourMenuItemActive : {}) }} onClick={() => choose(h)}>
                  {h}
                </div>
              ))}
            </div>
            <div style={hourMenuFade} />
          </div>
        )}
      </div>
    </>
  )
}

/* ---------- STYLES ---------- */

// Encapsule le bouton + son menu : ancre le popover (position absolute) et
// reste au-dessus de hourMenuOverlay (voir ci-dessous) pour que le clic sur
// le bouton d'une autre fecha bascule directement le menu sans passer par un
// premier clic qui ne ferait que fermer l'overlay.
const hourFieldWrap: React.CSSProperties = { position: "relative", zIndex: 16 }

// Quand son menu est ouvert, une fecha passe devant les fechas suivantes
// (même zIndex 16 sinon) : sur 3 fechas rapprochées, le popover d'une des
// premières déborderait visuellement sous la rangée du dessous sans ça.
const hourFieldWrapOpen: React.CSSProperties = { zIndex: 20 }

const hourTrigger: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 6,
  padding: "9px 12px",
  borderRadius: 12,
  border: "1px solid #E5E2DB",
  background: "#fff",
  color: "#333",
  fontSize: 13.5,
  fontWeight: 500,
  cursor: "pointer",
}

// Clic n'importe où en dehors du menu pour le refermer — transparent, sous
// hourFieldWrap (zIndex 16) mais au-dessus du reste de la page.
const hourMenuOverlay: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 15,
}

const hourMenuAnchor: React.CSSProperties = {
  position: "absolute",
  right: 0,
  top: "calc(100% + 6px)",
  width: 150,
}

// Scrollbar masquée (voir .vb-hide-scrollbar dans globals.css, même pattern
// que .hero-gallery-track) — le fondu ci-dessous signale qu'il reste des
// heures à faire défiler plutôt que de laisser un bord coupé net.
const hourMenu: React.CSSProperties = {
  maxHeight: 180,
  overflowY: "auto",
  background: "#fff",
  border: "1px solid #D8D5CE",
  borderRadius: 12,
  boxShadow: "0 8px 20px rgba(0,0,0,0.08)",
}

const hourMenuItem: React.CSSProperties = {
  padding: "9px 12px",
  fontSize: 13,
  fontWeight: 500,
  color: "#444",
  cursor: "pointer",
}

const hourMenuItemActive: React.CSSProperties = {
  background: "#F7F5F2",
  color: "#152F40",
  fontWeight: 600,
}

const hourMenuFade: React.CSSProperties = {
  position: "absolute",
  left: 1,
  right: 1,
  bottom: 1,
  height: 22,
  background: "linear-gradient(to bottom, rgba(255,255,255,0), #fff)",
  borderRadius: "0 0 12px 12px",
  pointerEvents: "none",
}
