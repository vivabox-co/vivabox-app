"use client"

import { useState } from "react"
import type { MenuOption } from "@/lib/constants/menus"
import type { LateMenus } from "@/lib/utils/lateMenus"
import MenuPicker from "./MenuPicker"
import { reportError } from "@/lib/utils/reportError"

// Premier choix des menus d'une réservation déjà confirmée (voir
// lib/utils/lateMenus). Une fois enregistré, MenuRecap prend le relais.
export default function LateMenuChoice({
  bookingId,
  late,
  menus,
  onSaved,
}: {
  bookingId: string
  late: LateMenus
  menus: MenuOption[]
  onSaved: () => void
}) {
  const [value, setValue] = useState<(string | null)[]>(() => Array(late.people).fill(null))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const incomplete = value.some((v) => !v)
  const day = new Date(`${late.date}T00:00:00Z`).toLocaleDateString("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).replace(",", "")

  async function save() {
    if (incomplete || saving) return
    setSaving(true)
    setError("")
    try {
      const res = await fetch(`/api/booking/${bookingId}/menus`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ menus: value }),
      })
      const data = await res.json()
      if (data.success) {
        onSaved()
        return
      }
      if (data.error !== "INVALID_STATUS") reportError("Choix de menu après confirmation", data.error, { bookingId })
      setError(
        data.error === "INVALID_STATUS"
          ? "Ya no es posible guardar desde aquí: escríbenos por WhatsApp."
          : "No pudimos guardar tu elección. Intenta de nuevo."
      )
    } catch (err) {
      reportError("Choix de menu après confirmation", "NETWORK_ERROR", { bookingId, detail: err })
      setError("Error de conexión. Intenta de nuevo.")
    }
    setSaving(false)
  }

  return (
    <section style={card}>
      <h2 style={title}>Elige tu menú</h2>
      <p style={intro}>Un menú por persona. Elige antes del {day} a las 12:00 m.</p>
      <MenuPicker menus={menus} value={value} onChange={setValue} />
      <p style={note}>Revisa bien: después de guardar, los cambios se hacen por WhatsApp.</p>
      {error && <p style={errorText}>{error}</p>}
      <button type="button" onClick={save} disabled={saving || incomplete} style={{ ...primary, opacity: saving || incomplete ? 0.45 : 1 }}>
        {saving ? "Guardando..." : "Guardar menús"}
      </button>
    </section>
  )
}

const card: React.CSSProperties = { marginBottom: 18, padding: 20, borderRadius: 20, border: "1px solid #ECEAE5", background: "#fff" }
const title: React.CSSProperties = { margin: 0, fontSize: 19, fontWeight: 700, color: "#152F40", letterSpacing: -0.2 }
const intro: React.CSSProperties = { margin: "6px 0 0", fontSize: 13.5, lineHeight: 1.45, color: "#444" }
const note: React.CSSProperties = { margin: "12px 0 0", fontSize: 12.5, color: "#6B7280", lineHeight: 1.45 }
const errorText: React.CSSProperties = { margin: "10px 0 0", fontSize: 13, color: "#B42318" }
const primary: React.CSSProperties = {
  marginTop: 10,
  width: "100%",
  minHeight: 48,
  borderRadius: 999,
  border: "none",
  background: "#152F40",
  color: "#fff",
  fontSize: 14,
  fontWeight: 600,
  cursor: "pointer",
}
