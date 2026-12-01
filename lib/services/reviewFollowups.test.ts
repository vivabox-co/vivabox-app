import { describe, expect, it } from "vitest"
import { buildFollowupMessage, extractWhatsappDigits } from "./reviewFollowups"

describe("extractWhatsappDigits", () => {
  it("extrait le numéro replié dans le message", () => {
    expect(extractWhatsappDigits("Personas: 2 · WhatsApp: +57 300 123 4567")).toBe("573001234567")
    expect(extractWhatsappDigits("WhatsApp: 3001234567")).toBe("573001234567")
    expect(extractWhatsappDigits("WhatsApp: +1 415 555 2671 · otro")).toBe("14155552671")
  })
  it("renvoie null sans numéro exploitable", () => {
    expect(extractWhatsappDigits(null)).toBeNull()
    expect(extractWhatsappDigits("Personas: 2")).toBeNull()
    expect(extractWhatsappDigits("WhatsApp: 12")).toBeNull()
  })
})

describe("buildFollowupMessage", () => {
  it("contient le prénom, l'expérience et le lien", () => {
    const m = buildFollowupMessage("Ana María Pérez", "Spa", "https://x/opinion/t")
    expect(m).toContain("Hola Ana")
    expect(m).toContain('"Spa"')
    expect(m).toContain("https://x/opinion/t")
  })
})
