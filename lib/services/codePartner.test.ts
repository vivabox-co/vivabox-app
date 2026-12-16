import { describe, expect, it } from "vitest"
import { getCodePartner, partnerSlugForBuyerEmail } from "./codePartner"

describe("partnerSlugForBuyerEmail", () => {
  it.each([
    ["gabriela.perez@somosorion.com", "orion"],
    ["  Alguien@SomosOrion.com ", "orion"],
    ["compras@ignia.com", "ignia"],
    ["alguien@gmail.com", null],
    ["alguien@falsosomosorion.com", null],
    ["", null],
    [null, null],
  ])("%s -> %s", (email, expected) => {
    expect(partnerSlugForBuyerEmail(email)).toBe(expected)
  })
})

describe("getCodePartner", () => {
  it("ne lève pas et renvoie undefined si la base ne répond pas", async () => {
    const broken = {
      from: () => {
        throw new Error("down")
      },
    } as unknown as Parameters<typeof getCodePartner>[0]
    await expect(getCodePartner(broken, "VIVA00000000")).resolves.toBeUndefined()
  })
})
