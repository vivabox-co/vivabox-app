import { describe, expect, it } from "vitest"
import { formatDateEs } from "./formatDateEs"

// Ces tests doivent passer quel que soit le fuseau du processus : lance-les
// avec `npm run test:tz` (UTC puis America/Bogota, plus un fuseau à l'est).
describe("formatDateEs", () => {
  it("n'a jamais de décalage d'un jour (cas réel : samedi 28 novembre 2026)", () => {
    expect(formatDateEs("2026-11-28")).toBe("sábado, 28 de noviembre de 2026")
    expect(formatDateEs("2026-11-27")).toBe("viernes, 27 de noviembre de 2026")
    expect(formatDateEs("2026-11-30")).toBe("lunes, 30 de noviembre de 2026")
  })

  it("gère les bords de mois et d'année", () => {
    expect(formatDateEs("2026-12-31")).toBe("jueves, 31 de diciembre de 2026")
    expect(formatDateEs("2027-01-01")).toBe("viernes, 1 de enero de 2027")
  })

  it("gère null et les valeurs invalides", () => {
    expect(formatDateEs(null)).toBe("")
    expect(formatDateEs("pas-une-date")).toBe("pas-une-date")
  })
})
