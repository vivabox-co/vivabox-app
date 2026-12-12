import { describe, expect, it } from "vitest"
import {
  emptyGuestDetails,
  getBookingRequirements,
  hasAnyRequirement,
  isGuestDetailsComplete,
  missingAnswers,
  parseGuestDetails,
} from "./bookingFields"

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
  it("format inhabituel : accepté mais marqué à vérifier", () => {
    const out = parseGuestDetails(req, { consent: true, document: { type: "CC", number: "12" } })
    expect(out?.document).toEqual({ type: "CC", number: "12", verify: true })
  })
  it("refuse un numéro absent ou un type inconnu", () => {
    expect(parseGuestDetails(req, { consent: true, document: { type: "CC", number: "" } })).toBeNull()
    expect(parseGuestDetails(req, { consent: true, document: { type: "ZZ", number: "123456" } })).toBeNull()
  })
  it("accompagnant facultatif : vide, partiel ou complet", () => {
    const two = getBookingRequirements("estancias", "x", 2)
    const base = { consent: true, document: doc }
    expect(parseGuestDetails(two, { ...base, companion: { nombre: "", apellido: "" } })?.companion).toEqual({})
    expect(parseGuestDetails(two, { ...base, companion: { nombre: "Ana", apellido: "" } })?.companion).toEqual({
      nombre: "Ana",
    })
    const passport = { type: "PA", number: "AB123456" }
    expect(parseGuestDetails(two, { ...base, companion: { document: passport } })?.companion?.document).toEqual({
      ...passport,
      verify: true,
    })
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
    const out = parseGuestDetails(g, { consent: true, dietary: ["inconnu", 42, "gluten"] })
    expect(out?.dietary).toEqual({ tags: ["gluten"] })
  })
  it("gastro : exige une réponse, « ninguna » comprise", () => {
    const g = getBookingRequirements("gastro", "x", 1)
    expect(parseGuestDetails(g, { consent: true, dietary: [] })).toBeNull()
    expect(parseGuestDetails(g, { consent: true, dietary: ["ninguna"] })?.dietary).toEqual({ tags: ["ninguna"] })
    expect(parseGuestDetails(g, { consent: true, dietary: ["ninguna", "gluten"] })?.dietary).toEqual({ tags: ["gluten"] })
  })
})

describe("réponses obligatoires", () => {
  it("santé et grossesse : une réponse oui ou non est exigée", () => {
    const req = getBookingRequirements("bienestar", "x", 1)
    expect(parseGuestDetails(req, { consent: true })).toBeNull()
    expect(parseGuestDetails(req, { consent: true, hasMedical: false, pregnant: false })?.medical).toEqual({ has: false })
  })
  it("dit ce qui manque, puis plus rien", () => {
    const req = getBookingRequirements("gastro", "x", 1)
    const d = { ...emptyGuestDetails(), consent: true }
    expect(missingAnswers(req, d)).toEqual(["alergias"])
    expect(missingAnswers(req, { ...d, dietaryHas: true })).toEqual(["cuál es tu alergia o restricción"])
    expect(missingAnswers(req, { ...d, dietaryHas: true, dietary: ["gluten"], dietaryOther: true })).toHaveLength(1)
    expect(isGuestDetailsComplete(req, { ...d, dietaryHas: false, dietary: ["ninguna"] })).toBe(true)
  })
})
