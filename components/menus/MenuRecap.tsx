"use client"

import { useState } from "react"
import type { MenuOption, StoredMenuChoice } from "@/lib/constants/menus"
import { getWhatsAppLink } from "@/lib/constants/contact"
import MenuIcon from "./MenuIcon"
import MenuPicker from "./MenuPicker"
import { reportError } from "@/lib/utils/reportError"

// Menus d'une réservation existante, modifiables tant que le lieu n'a pas
// confirmé (le serveur revérifie, voir /api/booking/[bookingId]/menus).
export default function MenuRecap({
  bookingId,
  choices,
  menus,
  editable,
  onSaved,
}: {
  bookingId: string
  choices: StoredMenuChoice[]
  menus?: MenuOption[]
  editable: boolean
  onSaved?: () => void
}) {
  const [draft, setDraft] = useState<(string | null)[] | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  async function save() {
    if (!draft || saving) return
    setSaving(true)
    setError("")
    try {
      const res = await fetch(`/api/booking/${bookingId}/menus`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ menus: draft }),
      })
      const data = await res.json()
      if (data.success) {
        setDraft(null)
        onSaved?.()
      } else {
        if (data.error !== "INVALID_STATUS") reportError("Changement de menu", data.error, { bookingId })
        setError(
          data.error === "INVALID_STATUS"
            ? "El lugar ya confirmó tu reserva: escríbenos para cambiar el menú."
            : "No pudimos guardar el cambio. Intenta de nuevo."
        )
      }
    } catch (err) {
      reportError("Changement de menu", "NETWORK_ERROR", { bookingId, detail: err })
      setError("Error de conexión. Intenta de nuevo.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <section style={card}>
      <h2 style={title}>{choices.length > 1 ? "Sus menús" : "Tu menú"}</h2>

      {draft && menus ? (
        <>
          <MenuPicker menus={menus} value={draft} onChange={setDraft} />
          {error && <p style={errorText}>{error}</p>}
          <button type="button" onClick={save} disabled={saving || draft.some((v) => !v)} style={{ ...primary, opacity: saving || draft.some((v) => !v) ? 0.45 : 1 }}>
            {saving ? "Guardando..." : "Guardar menús"}
          </button>
          <button type="button" onClick={() => { setDraft(null); setError("") }} style={secondary}>
            Cancelar
          </button>
        </>
      ) : (
        <>
          {choices.map((choice, i) => (
            <div key={i} style={person}>
              <MenuIcon icon={choice.icon} size={72} />
              <div style={{ minWidth: 0 }}>
                <div style={personWho}>{i === 0 ? "Tú" : i === 1 ? "Tu acompañante" : `Persona extra ${i - 1}`}</div>
                <div style={personMenu}>Menú {choice.label.toLowerCase()}</div>
                <div style={dishes}>{choice.dishes.join(" · ")}</div>
              </div>
            </div>
          ))}
          {(editable ? !!menus?.length : true) && <p style={note}>
            {editable
              ? "Puedes cambiarlos hasta que el lugar confirme tu fecha."
              : "El lugar ya tiene tu elección. Si necesitas cambiar algo, lo revisamos contigo."}
          </p>}
          {editable && menus?.length ? (
            <button
              type="button"
              // Un menu retiré de la carte depuis la réservation est à rechoisir.
              onClick={() => setDraft(choices.map((c) => (menus.some((m) => m.id === c.id) ? c.id : null)))}
              style={secondary}
            >
              Cambiar menús
            </button>
          ) : !editable ? (
            <a href={getWhatsAppLink("Hola, quiero cambiar el menú de mi reserva.")} target="_blank" rel="noreferrer" style={link}>
              Escríbenos por WhatsApp
            </a>
          ) : null}
        </>
      )}
    </section>
  )
}

const card: React.CSSProperties = { marginBottom: 18, padding: 20, borderRadius: 20, border: "1px solid #ECEAE5", background: "#fff" }
const title: React.CSSProperties = { margin: "0 0 12px", fontSize: 19, fontWeight: 700, color: "#152F40", letterSpacing: -0.2 }
const person: React.CSSProperties = { display: "flex", alignItems: "center", gap: 14, padding: "12px 0", borderTop: "1px solid #ECEAE5" }
const personWho: React.CSSProperties = { fontSize: 12, fontWeight: 700, textTransform: "uppercase", color: "#6B7280" }
const personMenu: React.CSSProperties = { fontSize: 15, fontWeight: 700, color: "#152F40", margin: "3px 0 4px" }
const dishes: React.CSSProperties = { fontSize: 13, lineHeight: 1.45, color: "#444" }
const note: React.CSSProperties = { margin: "6px 0 0", fontSize: 12.5, color: "#6B7280", lineHeight: 1.45 }
const errorText: React.CSSProperties = { margin: "10px 0 0", fontSize: 13, color: "#B42318" }
const secondary: React.CSSProperties = {
  marginTop: 12,
  width: "100%",
  minHeight: 44,
  borderRadius: 999,
  border: "1px solid #D0D0D0",
  background: "#fff",
  fontSize: 13,
  fontWeight: 600,
  color: "#152F40",
  cursor: "pointer",
}
const primary: React.CSSProperties = { ...secondary, border: "none", background: "#152F40", color: "#fff" }
const link: React.CSSProperties = { display: "inline-block", marginTop: 10, fontSize: 13, fontWeight: 600, color: "#152F40" }
