import { describe, expect, it } from "vitest"
import { normalizeCode } from "./normalizeCode"
import { extractCode } from "./extractCode"
import { isValidEmail } from "./isValidEmail"
import { buildSurplusReference } from "./bookingSurplusReference"

describe("normalizeCode", () => {
  it("ignore casse, espaces et tirets", () => {
    expect(normalizeCode("viva-ab3d7")).toBe("VIVAAB3D7")
    expect(normalizeCode(" VIVA AB3D7 ")).toBe("VIVAAB3D7")
  })
  it("tolère les valeurs vides", () => {
    expect(normalizeCode("")).toBe("")
  })
})

describe("extractCode", () => {
  it("retrouve un code au milieu de bruit OCR", () => {
    expect(extractCode("Tu código\nViva-K7M2-9QXD ~")).toBe("VIVAK7M29QXD")
  })
  it("refuse les caractères ambigus et les codes trop courts", () => {
    expect(extractCode("VIVA-K7M2-9QX0")).toBeNull()
    expect(extractCode("VIVA-K7M2")).toBeNull()
    expect(extractCode("")).toBeNull()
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
})
