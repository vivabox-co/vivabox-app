import { describe, expect, it } from "vitest"
import { formatAsYouType, isValidNationalNumber, toE164 } from "./phoneNumber"

describe("téléphone", () => {
  it("normalise un mobile colombien en E.164", () => {
    expect(toE164("300 123 4567", "CO")).toBe("+573001234567")
  })
  it("renvoie une chaîne vide si invalide", () => {
    expect(toE164("123", "CO")).toBe("")
    expect(toE164("", "CO")).toBe("")
  })
  it("valide selon le pays choisi", () => {
    expect(isValidNationalNumber("300 123 4567", "CO")).toBe(true)
    expect(isValidNationalNumber("300 123 4567", "FR")).toBe(false)
  })
  it("reformate pendant la saisie sans perdre les chiffres", () => {
    expect(formatAsYouType("3001234567", "CO").replace(/\D/g, "")).toBe("3001234567")
  })
})
