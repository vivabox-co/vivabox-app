"use client"

import { useState } from "react"
import { ChevronRight, Plus } from "lucide-react"
import BottomSheet from "@/components/ui/BottomSheet"
import { mainDish, type MenuOption } from "@/lib/constants/menus"
import MenuCard from "./MenuCard"
import MenuIcon from "./MenuIcon"

// Une ligne par personne ; toucher une ligne ouvre les menus dans un panneau.
// `value` a une case par personne (null = pas encore choisi).
export default function MenuPicker({
  menus,
  value,
  onChange,
  firstName,
}: {
  menus: MenuOption[]
  value: (string | null)[]
  onChange: (next: (string | null)[]) => void
  firstName?: string
}) {
  const [openFor, setOpenFor] = useState<number | null>(null)

  function who(i: number): string {
    if (i === 0) return firstName ? `${firstName} (tú)` : "Tú"
    if (i === 1) return "Tu acompañante"
    return `Persona extra ${i - 1}`
  }

  function pick(id: string) {
    onChange(value.map((current, i) => (i === openFor ? id : current)))
    setOpenFor(null)
  }

  const canCopy = value.length > 1 && !!value[0] && value.slice(1).every((v) => !v)

  return (
    <>
      {value.map((id, i) => {
        const menu = menus.find((m) => m.id === id)
        return (
          <button
            key={i}
            type="button"
            onClick={() => setOpenFor(i)}
            style={{ ...row, border: menu ? "1px solid #152F40" : "1px dashed #9CA3AF" }}
          >
            {!menu ? (
              <span style={emptyIcon}>
                <Plus size={22} color="#6B7280" />
              </span>
            ) : (
              <MenuIcon icon={menu.icon} size={ROW_ICON} />
            )}
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={rowWho}>{who(i)}</span>
              <span style={rowName}>{menu ? `Menú ${menu.label.toLowerCase()}` : "Elegir menú"}</span>
              <span style={rowHint}>{menu ? mainDish(menu) : `${menus.length} opciones`}</span>
            </span>
            <ChevronRight size={20} color="#6B7280" style={{ flexShrink: 0 }} />
          </button>
        )
      })}

      {canCopy && (
        <button type="button" onClick={() => onChange(value.map(() => value[0]))} style={copyLink}>
          {value.length === 2 ? "Mismo menú para mi acompañante" : "Mismo menú para todos"}
        </button>
      )}

      <BottomSheet
        expanded
        open={openFor !== null}
        onClose={() => setOpenFor(null)}
        body={
          openFor === null ? null : (
            <div style={sheetBody}>
              <h2 style={sheetTitle}>{openFor === 0 ? "Tu menú" : `Menú de ${who(openFor).replace(/^Tu /, "tu ").replace(/^Persona/, "la persona")}`}</h2>
              {menus.map((menu) => (
                <button
                  key={menu.id}
                  type="button"
                  aria-pressed={value[openFor] === menu.id}
                  onClick={() => pick(menu.id)}
                  style={{ ...option, border: value[openFor] === menu.id ? "2px solid #152F40" : "1px solid #ECEAE5" }}
                >
                  <MenuCard menu={menu} iconSize={SHEET_ICON} compact />
                </button>
              ))}
            </div>
          )
        }
      />
    </>
  )
}

const ROW_ICON = 64
const SHEET_ICON = 64
const row: React.CSSProperties = {
  width: "100%",
  minHeight: 68,
  display: "flex",
  alignItems: "center",
  gap: 12,
  padding: "12px 14px",
  marginTop: 10,
  borderRadius: 14,
  background: "#fff",
  textAlign: "left",
  color: "#152F40",
  cursor: "pointer",
}
const rowWho: React.CSSProperties = { display: "block", fontSize: 12, fontWeight: 700, textTransform: "uppercase", color: "#6B7280" }
const rowName: React.CSSProperties = { display: "block", fontSize: 15, fontWeight: 700, marginTop: 3 }
const rowHint: React.CSSProperties = { display: "block", fontSize: 12.5, color: "#6B7280", marginTop: 2 }
const emptyIcon: React.CSSProperties = {
  width: ROW_ICON,
  height: ROW_ICON,
  boxSizing: "border-box",
  flexShrink: 0,
  borderRadius: "50%",
  border: "2px dashed #C7CBD1",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
}
const copyLink: React.CSSProperties = {
  marginTop: 6,
  minHeight: 44,
  background: "none",
  border: "none",
  padding: 0,
  fontSize: 13,
  fontWeight: 600,
  color: "#152F40",
  textDecoration: "underline",
  cursor: "pointer",
}
const sheetBody: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 8, padding: "0 16px 24px" }
const sheetTitle: React.CSSProperties = { margin: "0 0 4px", fontSize: 19, fontWeight: 700, color: "#152F40" }
const option: React.CSSProperties = {
  display: "block",
  width: "100%",
  flexShrink: 0,
  textAlign: "left",
  padding: "8px 12px",
  borderRadius: 16,
  background: "#fff",
  color: "#152F40",
  cursor: "pointer",
}
