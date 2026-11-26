"use client"

import { useRef } from "react"
import { BirthParts } from "./shared"
import { input } from "./styles"

// Fecha de nacimiento en 3 champs numériques JJ / MM / AAAA : le passage au
// champ suivant est automatique dès qu'un champ est plein.
export function BirthInput({
  value,
  onChange,
  invalid,
  disabled,
}: {
  value: BirthParts
  onChange: (value: BirthParts) => void
  invalid: boolean
  disabled?: boolean
}) {
  const mesRef = useRef<HTMLInputElement>(null)
  const anioRef = useRef<HTMLInputElement>(null)

  const field = (key: keyof BirthParts, max: number, placeholder: string, next?: React.RefObject<HTMLInputElement | null>) => (
    <input
      ref={key === "mes" ? mesRef : key === "anio" ? anioRef : undefined}
      value={value[key]}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, "").slice(0, max)
        onChange({ ...value, [key]: digits })
        if (digits.length === max && next?.current) next.current.focus()
      }}
      placeholder={placeholder}
      inputMode="numeric"
      autoComplete={key === "dia" ? "bday-day" : key === "mes" ? "bday-month" : "bday-year"}
      aria-label={key === "dia" ? "Día" : key === "mes" ? "Mes" : "Año"}
      disabled={disabled}
      style={{
        ...input,
        marginBottom: 0,
        textAlign: "center",
        minWidth: 0,
        ...(invalid ? { border: "1px solid #d92d20" } : {}),
      }}
    />
  )

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1.6fr", gap: 10, marginBottom: 12 }}>
      {field("dia", 2, "DD", mesRef)}
      {field("mes", 2, "MM", anioRef)}
      {field("anio", 4, "AAAA")}
    </div>
  )
}
