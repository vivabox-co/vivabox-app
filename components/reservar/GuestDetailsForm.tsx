"use client"

import { useEffect, useRef, useState } from "react"
import { Check, ChevronDown, ChevronUp, HeartHandshake, IdCard, Salad, ShieldCheck, Users } from "lucide-react"
import {
  DIETARY_OPTIONS,
  DOC_TYPES,
  docNeedsNationality,
  docNumberLooksValid,
  hasAnyRequirement,
  type BookingRequirements,
  type GuestDetailsDraft,
  type PersonDocument,
} from "@/lib/constants/bookingFields"

type Props = {
  requirements: BookingRequirements
  value: GuestDetailsDraft
  onChange: (next: GuestDetailsDraft) => void
  // L'expérience fait choisir un menu par personne.
  hasMenus?: boolean
  // Un menu végétarien existe : la pastille « Vegetariano » ferait doublon.
  hideVegetarian?: boolean
}

export function DocumentFields({
  doc,
  onChange,
  optional = false,
}: {
  doc: PersonDocument
  onChange: (next: PersonDocument) => void
  optional?: boolean
}) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: Event) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("pointerdown", close)
    return () => document.removeEventListener("pointerdown", close)
  }, [open])

  const current = DOC_TYPES.find((t) => t.value === doc.type)

  return (
    <>
      <label style={{ ...fieldLabel, marginTop: 0 }}>Tipo y número de documento</label>
      <div ref={wrapRef}>
        <div style={nameRow}>
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            style={{ ...selectBtn, borderColor: open ? "#152F40" : "#ddd" }}
          >
            <span>{current?.label ?? "Tipo"}</span>
            {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
          <input
            value={doc.number}
            onChange={(e) => onChange({ ...doc, number: e.target.value })}
            placeholder="Ej. 80.123.456"
            inputMode="text"
            autoComplete="off"
            style={{ ...input, flex: 1, minWidth: 0 }}
          />
        </div>

        {open && (
          <div role="listbox" style={menu}>
            {DOC_TYPES.map((t) => {
              const on = doc.type === t.value
              return (
                <button
                  key={t.value}
                  type="button"
                  role="option"
                  aria-selected={on}
                  onClick={() => {
                    onChange({ ...doc, type: t.value })
                    setOpen(false)
                  }}
                  style={{ ...menuItem, background: on ? "#F3F1EC" : "#fff", fontWeight: on ? 600 : 400 }}
                >
                  <span>
                    {t.label}
                    {t.hint && <small style={menuHint}> {t.hint}</small>}
                  </span>
                  {on && <Check size={15} />}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {doc.number.trim() !== "" && !docNumberLooksValid(doc.type, doc.number) && (
        <p style={warnText} role="status">
          Revisa el número: no parece un {current?.label ?? "documento"} usual. Puedes continuar, el lugar lo
          confirmará en el check-in.
        </p>
      )}

      {docNeedsNationality(doc.type) && (
        <>
          <label style={fieldLabel}>Nacionalidad{optional ? " (opcional)" : ""}</label>
          <input
            value={doc.nationality}
            onChange={(e) => onChange({ ...doc, nationality: e.target.value })}
            placeholder="Ej. Venezolana"
            autoComplete="off"
            style={input}
          />
        </>
      )}
    </>
  )
}

function Toggle({ label, on, onToggle }: { label: string; on: boolean; onToggle: () => void }) {
  return (
    <div style={toggleRow}>
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        onClick={onToggle}
        style={{ ...track, background: on ? "#152F40" : "#D0D0D0" }}
      >
        <span style={{ ...thumb, left: on ? 15 : 2 }} />
      </button>
    </div>
  )
}

export default function GuestDetailsForm({ requirements: r, value, onChange, hasMenus, hideVegetarian }: Props) {
  if (!hasAnyRequirement(r)) return null

  const set = (patch: Partial<GuestDetailsDraft>) => onChange({ ...value, ...patch })

  return (
    <>
      {r.document && (
        <section style={section}>
          <h2 style={sectionTitle}>
            <IdCard size={17} style={sectionTitleIcon} />
            Tu documento
          </h2>
          <DocumentFields doc={value.document} onChange={(document) => set({ document })} />
          <p style={helperText}>
            Este lugar nos pide tu documento para registrarte en el check-in. Solo se comparte con el lugar de tu
            experiencia.
          </p>
        </section>
      )}

      {r.companion && (
        <section style={section}>
          <h2 style={sectionTitle}>
            <Users size={17} style={sectionTitleIcon} />
            Tu acompañante <span style={optionalTag}>(opcional)</span>
          </h2>
          <p style={{ ...helperText, margin: "-6px 0 14px", color: "#152F40" }}>
            Te recomendamos agregar sus datos ahora: así evitan filas y esperas al llegar. Si no los tienes a la mano,
            puedes continuar y completarlos después.
          </p>
          <div style={nameRow}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <label style={{ ...fieldLabel, marginTop: 0 }}>Nombre</label>
              <input
                value={value.companion.nombre}
                onChange={(e) => set({ companion: { ...value.companion, nombre: e.target.value } })}
                style={input}
                autoComplete="off"
              />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <label style={{ ...fieldLabel, marginTop: 0 }}>Apellido</label>
              <input
                value={value.companion.apellido}
                onChange={(e) => set({ companion: { ...value.companion, apellido: e.target.value } })}
                style={input}
                autoComplete="off"
              />
            </div>
          </div>
          <div style={{ height: 12 }} />
          <DocumentFields
            doc={value.companion.document}
            onChange={(document) => set({ companion: { ...value.companion, document } })}
            optional
          />
          <p style={helperText}>El lugar registra a los dos huéspedes en el check-in. Solo se comparte con el lugar de tu experiencia.</p>
        </section>
      )}

      {(r.body || r.medical || r.pregnancy) && (
        <section style={section}>
          <h2 style={sectionTitle}>
            {r.body ? (
              <ShieldCheck size={17} style={sectionTitleIcon} />
            ) : (
              <HeartHandshake size={17} style={sectionTitleIcon} />
            )}
            {r.body ? "Para tu seguridad" : "Para cuidarte mejor"}
          </h2>

          {r.body && (
            <>
              <div style={nameRow}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <label style={{ ...fieldLabel, marginTop: 0 }}>Peso (kg)</label>
                  <input
                    value={value.weightKg}
                    onChange={(e) => set({ weightKg: e.target.value })}
                    inputMode="decimal"
                    style={input}
                  />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <label style={{ ...fieldLabel, marginTop: 0 }}>Estatura (cm)</label>
                  <input
                    value={value.heightCm}
                    onChange={(e) => set({ heightCm: e.target.value })}
                    inputMode="numeric"
                    style={input}
                  />
                </div>
              </div>
              <p style={helperText}>El lugar lo pide para elegir el equipo adecuado y cuidar tu seguridad.</p>
            </>
          )}

          {r.medical && (
            <>
              <Toggle
                label="¿Tienes alguna condición médica o lesión?"
                on={value.hasMedical}
                onToggle={() => set({ hasMedical: !value.hasMedical })}
              />
              {value.hasMedical && (
                <input
                  value={value.medicalDetail}
                  onChange={(e) => set({ medicalDetail: e.target.value })}
                  placeholder="Cuéntanos cuál (ej. rodilla operada)"
                  style={input}
                />
              )}
              <p style={helperText}>
                El lugar lo pide para adaptar la actividad a ti. Solo se comparte con el lugar de tu experiencia.
              </p>
            </>
          )}

          {r.pregnancy && (
            <>
              <Toggle
                label="Estoy embarazada"
                on={value.pregnant}
                onToggle={() => set({ pregnant: !value.pregnant })}
              />
              <p style={helperText}>El lugar lo pide para adaptar o evitar ciertas actividades.</p>
            </>
          )}
        </section>
      )}

      {r.dietary && (
        <section style={section}>
          <h2 style={sectionTitle}>
            <Salad size={17} style={sectionTitleIcon} />
            Intolerancias y alergias
          </h2>
          <div style={chipRow}>
            {DIETARY_OPTIONS.filter((o) => !(hideVegetarian && o.value === "vegetariano")).map((o) => {
              const on = value.dietary.includes(o.value)
              return (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    set({
                      dietary: on ? value.dietary.filter((d) => d !== o.value) : [...value.dietary, o.value],
                    })
                  }
                  style={on ? chipOn : chip}
                >
                  {o.label}
                </button>
              )
            })}
          </div>
          <label style={fieldLabel}>Algo más que debamos saber</label>
          <input
            value={value.dietaryNote}
            onChange={(e) => set({ dietaryNote: e.target.value })}
            placeholder="Ej. alergia al maní"
            style={input}
          />
          <p style={helperText}>
            {hasMenus
              ? "Opcional. Si es solo para una persona, dinos para quién."
              : "Opcional. El lugar lo usa para cuidar lo que te sirven. Si son dos personas, se aplica a ambas."}
          </p>
        </section>
      )}

      <label style={consentRow}>
        <input
          type="checkbox"
          checked={value.consent}
          onChange={(e) => set({ consent: e.target.checked })}
          style={{ marginTop: 2, accentColor: "#152F40" }}
        />
        <span>
          Autorizo el tratamiento de estos datos para mi reserva, según la{" "}
          <a href="/legal/privacidad" target="_blank" rel="noreferrer" style={{ color: "#152F40" }}>
            política de privacidad
          </a>{" "}
          (Ley 1581).
        </span>
      </label>
    </>
  )
}

/* ---------- STYLES (alignés sur app/reservar/fechas/confirmar) ---------- */

const section: React.CSSProperties = {
  margin: "16px 20px 0 20px",
  padding: 20,
  borderRadius: 20,
  border: "1px solid #ECEAE5",
  background: "#fff",
}

const sectionTitle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  fontSize: 19,
  fontWeight: 700,
  color: "#152F40",
  letterSpacing: -0.2,
  margin: "0 0 14px",
}

const sectionTitleIcon: React.CSSProperties = { color: "#999", flexShrink: 0 }

const fieldLabel: React.CSSProperties = {
  display: "block",
  fontSize: 13,
  fontWeight: 600,
  color: "#555",
  margin: "12px 0 6px",
}

const input: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "12px 14px",
  borderRadius: 12,
  border: "1px solid #ddd",
  fontSize: 15,
}

const nameRow: React.CSSProperties = { display: "flex", gap: 10 }

const selectBtn: React.CSSProperties = {
  flex: "none",
  width: 104,
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 6,
  padding: "12px 12px",
  borderRadius: 12,
  border: "1px solid #ddd",
  background: "#fff",
  color: "#152F40",
  fontSize: 15,
  fontWeight: 600,
  cursor: "pointer",
}

const menu: React.CSSProperties = {
  marginTop: 6,
  borderRadius: 12,
  border: "1px solid #ddd",
  background: "#fff",
  overflow: "hidden",
}

const menuItem: React.CSSProperties = {
  width: "100%",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  padding: "12px 14px",
  border: "none",
  borderBottom: "1px solid #ECEAE5",
  color: "#152F40",
  fontSize: 15,
  textAlign: "left",
  cursor: "pointer",
}

const menuHint: React.CSSProperties = { color: "#999", fontSize: 12, fontWeight: 400 }

const helperText: React.CSSProperties = { margin: "8px 0 0", fontSize: 12.5, color: "#999", lineHeight: 1.4 }

const warnText: React.CSSProperties = { margin: "8px 0 0", fontSize: 12.5, color: "#B45309", lineHeight: 1.4 }

const optionalTag: React.CSSProperties = { fontSize: 13, fontWeight: 500, color: "#999" }

const chipRow: React.CSSProperties = { display: "flex", flexWrap: "wrap", gap: 8 }

const chip: React.CSSProperties = {
  padding: "8px 14px",
  borderRadius: 999,
  border: "1px solid #D0D0D0",
  background: "#fff",
  color: "#6B7280",
  fontSize: 13,
  fontWeight: 600,
  cursor: "pointer",
}

const chipOn: React.CSSProperties = { ...chip, background: "#152F40", borderColor: "#152F40", color: "#fff" }

const toggleRow: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  padding: "10px 0",
  fontSize: 14.5,
  color: "#152F40",
}

const track: React.CSSProperties = {
  position: "relative",
  width: 32,
  height: 19,
  borderRadius: 10,
  border: "none",
  padding: 0,
  flexShrink: 0,
  cursor: "pointer",
}

const thumb: React.CSSProperties = {
  position: "absolute",
  top: 2,
  width: 15,
  height: 15,
  borderRadius: "50%",
  background: "#fff",
}

const consentRow: React.CSSProperties = {
  display: "flex",
  gap: 10,
  alignItems: "flex-start",
  margin: "16px 20px 0",
  fontSize: 12.5,
  color: "#666",
  lineHeight: 1.45,
}
