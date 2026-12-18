import { describe, expect, it } from "vitest"
import { shouldPreload } from "./shouldPreload"

describe("shouldPreload", () => {
  it("précharge quand le navigateur ne donne pas d'information", () => {
    expect(shouldPreload(undefined)).toBe(true)
    expect(shouldPreload(null)).toBe(true)
    expect(shouldPreload({})).toBe(true)
  })
  it("précharge en 4G", () => {
    expect(shouldPreload({ effectiveType: "4g" })).toBe(true)
  })
  it("ne précharge pas en 3G, 2G ou 2G lente", () => {
    for (const t of ["3g", "2g", "slow-2g"]) expect(shouldPreload({ effectiveType: t })).toBe(false)
  })
  it("ne précharge pas en mode économie de données, même en 4G", () => {
    expect(shouldPreload({ saveData: true, effectiveType: "4g" })).toBe(false)
  })
})
