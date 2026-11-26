import { describe, expect, it } from "vitest"
import { getBookingRequirements, hasAnyRequirement, parseGuestDetails } from "./bookingFields"

const doc = { type: "CC", number: "1.020.345.678" }

describe("getBookingRequirements", () => {
  it("estancias : document, et accompagnant dès 2 personnes", () => {
    expect(getBookingRequirements("estancias", "x", 1)).toMatchObject({ document: true, companion: false })
    expect(getBookingRequirements("estancias", "x", 2)).toMatchObject({ document: true, companion: true })
  })
  it("catégorie inconnue : rien à demander", () => {
    expect(hasAnyRequirement(getBookingRequirements("autre", "x", 1))).toBe(false)
  })
})

describe("parseGuestDetails", () => {
  const req = getBookingRequirements("estancias", "x", 1)

  it("exige le consentement explicite", () => {
    expect(parseGuestDetails(req, { document: doc })).toBeNull()
  })
  it("nettoie le numéro de document", () => {
    const out = parseGuestDetails(req, { consent: true, document: doc })
    expect(out?.document).toEqual({ type: "CC", number: "1020345678" })
  })
  it("refuse un document trop court ou de type inconnu", () => {
    expect(parseGuestDetails(req, { consent: true, document: { type: "CC", number: "12" } })).toBeNull()
    expect(parseGuestDetails(req, { consent: true, document: { type: "ZZ", number: "123456" } })).toBeNull()
  })
  it("exige la nationalité pour un passeport", () => {
    const passport = { type: "PA", number: "AB123456" }
    expect(parseGuestDetails(req, { consent: true, document: passport })).toBeNull()
    expect(
      parseGuestDetails(req, { consent: true, document: { ...passport, nationality: "Francia" } })?.document,
    ).toEqual({ ...passport, nationality: "Francia" })
  })
  it("sans exigence, ne renvoie rien (rien à stocker)", () => {
    expect(parseGuestDetails(getBookingRequirements("autre", "x", 1), { consent: true })).toBeNull()
  })
  it("gastro : ne garde que les régimes connus", () => {
    const g = getBookingRequirements("gastro", "x", 1)
    const out = parseGuestDetails(g, { consent: true, dietary: ["inconnu", 42] })
    expect(out?.dietary).toEqual({ tags: [] })
  })
})
