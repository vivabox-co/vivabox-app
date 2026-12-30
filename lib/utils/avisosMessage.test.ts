import { describe, expect, it } from "vitest"
import { avisosMessage } from "./avisosMessage"

const ID = "a1b2c3d4-1111-4111-8111-111111111111"

describe("avisosMessage", () => {
  it("finit par la référence affichée sur le suivi", () => {
    expect(avisosMessage(ID, "Cata de café")).toBe(
      "Hola. Quiero recibir por WhatsApp los avisos de mi reserva: Cata de café. Referencia A1B2C3D4."
    )
  })

  it("reste lisible sans titre", () => {
    expect(avisosMessage(ID, " ")).toBe("Hola. Quiero recibir por WhatsApp los avisos de mi reserva. Referencia A1B2C3D4.")
  })
})
