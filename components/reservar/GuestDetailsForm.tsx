"use client"

import { useEffect, useRef, useState } from "react"
import { Check, ChevronDown, ChevronUp, HeartHandshake, IdCard, ShieldCheck, Users } from "lucide-react"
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
  // À plusieurs, les questions s'adressent au groupe : une seule réponse pour tous.
  totalPeople: number
  // Un menu végétarien existe : la case « Soy vegetariano » ferait doublon.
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

function YesNo({
  label,
  no,
  yes,
  value,
  onPick,
}: {
  label: string
  no: string
  yes: string
  value: boolean | null
  onPick: (yes: boolean) => void
}) {
  return (
    <div role="group" aria-label={label}>
      <p style={question}>{label}</p>
      <div style={yesNoRow}>
        {[false, true].map((v) => (
          <button
            key={String(v)}
            type="button"
            aria-pressed={value === v}
            onClick={() => onPick(v)}
            style={value === v ? answerOn : answer}
          >
            {v ? yes : no}
          </button>
        ))}
      </div>
    </div>
  )
}

function CheckRow({ label, on, onToggle }: { label: string; on: boolean; onToggle: () => void }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} onClick={onToggle} style={checkRow}>
      <span style={on ? boxOn : box}>{on && <Check size={15} strokeWidth={3} />}</span>
      {label}
    </button>
  )
}

export default function GuestDetailsForm({ requirements: r, value, onChange, totalPeople, hideVegetarian }: Props) {
  if (!hasAnyRequirement(r)) return null

  const set = (patch: Partial<GuestDetailsDraft>) => onChange({ ...value, ...patch })
  const group = totalPeople > 1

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
            {r.body
              ? group ? "Para su seguridad" : "Para tu seguridad"
              : group ? "Para cuidarlos mejor" : "Para cuidarte mejor"}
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
              <YesNo
                label={
                  group
                    ? "¿Alguno de ustedes tiene alguna lesión o condición de salud que debamos saber?"
                    : "¿Alguna lesión o condición de salud que debamos saber?"
                }
                no={group ? "No, ninguno" : "No, ninguna"}
                yes={group ? "Sí" : "Sí, tengo"}
                value={value.hasMedical}
                onPick={(has) => set({ hasMedical: has })}
              />
              {value.hasMedical && (
                <input
                  value={value.medicalDetail}
                  onChange={(e) => set({ medicalDetail: e.target.value })}
                  placeholder={group ? "Cuéntanos cuál y quién (ej. Ana, rodilla operada)" : "Cuéntanos cuál (ej. rodilla operada)"}
                  style={{ ...input, marginTop: 12 }}
                />
              )}
              <p style={helperText}>
                El lugar lo pide para adaptar la actividad a {group ? "ustedes" : "ti"}. Solo se comparte con el lugar de tu experiencia.
              </p>
            </>
          )}

          {r.pregnancy && (
            <>
              <div style={{ marginTop: 16 }}>
                <YesNo
                  label={group ? "¿Alguna de ustedes está embarazada?" : "¿Estás embarazada?"}
                  no="No"
                  yes="Sí"
                  value={value.pregnant}
                  onPick={(pregnant) => set({ pregnant })}
                />
              </div>
              <p style={helperText}>El lugar lo pide para adaptar o evitar ciertas actividades.</p>
            </>
          )}
        </section>
      )}

      {r.dietary && (
        <section style={section}>
          <YesNo
            label={
              group
                ? "¿Alguno de ustedes tiene alguna alergia o restricción al comer?"
                : "¿Tienes alguna alergia o restricción al comer?"
            }
            no={group ? "No, ninguno" : "No, como de todo"}
            yes={group ? "Sí" : "Sí, tengo"}
            value={value.dietaryHas}
            onPick={(has) =>
              set(
                has
                  ? { dietaryHas: true, dietary: value.dietary.filter((d) => d !== "ninguna") }
                  : { dietaryHas: false, dietary: ["ninguna"], dietaryNote: "", dietaryOther: false, dietaryWho: "" }
              )
            }
          />
          {value.dietaryHas && (
            <div style={checkList}>
              {DIETARY_OPTIONS.filter((o) => o.value !== "ninguna" && !(hideVegetarian && o.value === "vegetariano")).map((o) => {
                const on = value.dietary.includes(o.value)
                return (
                  <CheckRow
                    key={o.value}
                    label={group ? o.label.replace(/^Soy v/, "V") : o.label}
                    on={on}
                    onToggle={() =>
                      set({ dietary: on ? value.dietary.filter((d) => d !== o.value) : [...value.dietary, o.value] })
                    }
                  />
                )
              })}
              <CheckRow
                label="Otra cosa"
                on={value.dietaryOther}
                onToggle={() => set({ dietaryOther: !value.dietaryOther, dietaryNote: "" })}
              />
              {value.dietaryOther && (
                <input
                  value={value.dietaryNote}
                  onChange={(e) => set({ dietaryNote: e.target.value })}
                  aria-label="Cuéntanos cuál"
                  placeholder="Cuéntanos cuál (ej. alergia al huevo)"
                  style={input}
                />
              )}
              {group && (
                <>
                  <label style={fieldLabel}>
                    ¿Para quién? <span style={optionalTag}>(opcional)</span>
                  </label>
                  <input
                    value={value.dietaryWho}
                    onChange={(e) => set({ dietaryWho: e.target.value })}
                    aria-label="¿Para quién? (opcional)"
                    maxLength={100}
                    placeholder="Ej. solo Ana"
                    style={input}
                  />
                </>
              )}
            </div>
          )}
          <p style={helperText}>
            El lugar lo usa para cuidar lo que {group ? "les" : "te"} sirven.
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

const question: React.CSSProperties = { margin: "0 0 12px", fontSize: 16.5, fontWeight: 700, lineHeight: 1.3, color: "#152F40" }

const yesNoRow: React.CSSProperties = { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }

const answer: React.CSSProperties = {
  padding: "13px 6px",
  borderRadius: 12,
  border: "1.5px solid #DCD9D2",
  background: "#fff",
  color: "#152F40",
  fontSize: 14.5,
  fontWeight: 600,
  cursor: "pointer",
}
const answerOn: React.CSSProperties = { ...answer, border: "1.5px solid #152F40", background: "#152F40", color: "#fff" }

const checkList: React.CSSProperties = { marginTop: 12, paddingTop: 4, borderTop: "1px solid #F0EEE9" }

const checkRow: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 12,
  width: "100%",
  padding: "11px 0",
  border: "none",
  background: "none",
  color: "#152F40",
  fontSize: 15,
  textAlign: "left",
  cursor: "pointer",
}

const box: React.CSSProperties = {
  width: 22,
  height: 22,
  flexShrink: 0,
  display: "grid",
  placeItems: "center",
  borderRadius: 7,
  border: "1.5px solid #C9C6BF",
  color: "#fff",
}
const boxOn: React.CSSProperties = { ...box, border: "1.5px solid #152F40", background: "#152F40" }

const consentRow: React.CSSProperties = {
  display: "flex",
  gap: 10,
  alignItems: "flex-start",
  margin: "16px 20px 0",
  fontSize: 12.5,
  color: "#666",
  lineHeight: 1.45,
}
