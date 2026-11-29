import { describe, expect, it } from "vitest"
import { safeEqualSecret } from "./secretCompare"

describe("safeEqualSecret", () => {
  it("accepte le bon secret", () => {
    expect(safeEqualSecret("abc123", "abc123")).toBe(true)
  })

  it("refuse un mauvais secret, y compris de longueur différente", () => {
    expect(safeEqualSecret("abc124", "abc123")).toBe(false)
    expect(safeEqualSecret("x", "abc123")).toBe(false)
  })

  it("refuse tout quand le secret attendu n'est pas configuré", () => {
    expect(safeEqualSecret("undefined", undefined)).toBe(false)
    expect(safeEqualSecret("", "")).toBe(false)
    expect(safeEqualSecret("anything", "")).toBe(false)
  })

  it("refuse quand rien n'est reçu", () => {
    expect(safeEqualSecret(null, "abc123")).toBe(false)
    expect(safeEqualSecret(undefined, "abc123")).toBe(false)
  })
})
