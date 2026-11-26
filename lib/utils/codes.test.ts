import { describe, expect, it } from "vitest"
import { normalizeCode } from "./normalizeCode"
import { isValidEmail } from "./isValidEmail"
import { buildSurplusReference } from "./bookingSurplusReference"
import { EXTRA_PERSON_PRICE_COP } from "@/lib/constants/pricing"

describe("normalizeCode", () => {
  it("ignore casse, espaces et tirets", () => {
    expect(normalizeCode("viva-ab3d7")).toBe("VIVAAB3D7")
    expect(normalizeCode(" VIVA AB3D7 ")).toBe("VIVAAB3D7")
  })
  it("tolère les valeurs vides", () => {
    expect(normalizeCode("")).toBe("")
  })
})

describe("isValidEmail", () => {
  it("accepte/refuse les cas courants", () => {
    expect(isValidEmail("a@b.co")).toBe(true)
    expect(isValidEmail("a@b")).toBe(false)
    expect(isValidEmail("a b@c.co")).toBe(false)
  })
})

// Le webhook Wompi du site vitrine route sur ce préfixe : ne pas le changer sans lui.
describe("paiement du supplément", () => {
  it("garde le préfixe de référence attendu par le webhook", () => {
    expect(buildSurplusReference("abc-123")).toBe("booking-surplus-abc-123")
  })
  it("tarif par personne supplémentaire inchangé", () => {
    expect(EXTRA_PERSON_PRICE_COP).toBe(175000)
  })
})
