import { describe, expect, it } from "vitest"
import { clampExtraPeople, getBaseCapacity, getExtraPersonPrice } from "./pricing"

const duo = { format: "duo", extraPeopleOption: { allowed: true, maxExtraPeople: 2 } }
const solo = { format: "solo", extraPeopleOption: { allowed: true } }

describe("pricing", () => {
  it("cobra 90.000 por persona extra en una experiencia para dos", () => {
    expect(getExtraPersonPrice(duo)).toBe(90000)
    expect(getExtraPersonPrice({ format: "solo o duo" })).toBe(90000)
  })

  it("mantiene 175.000 en una experiencia para una persona", () => {
    expect(getBaseCapacity(solo)).toBe(1)
    expect(getExtraPersonPrice(solo)).toBe(175000)
  })

  it("respeta el máximo de la ficha", () => {
    expect(clampExtraPeople(duo, 5)).toBe(2)
    expect(clampExtraPeople(solo, 5)).toBe(5)
    expect(clampExtraPeople(solo, 1000)).toBe(20)
    expect(clampExtraPeople(duo, -1)).toBe(0)
    expect(clampExtraPeople(duo, NaN)).toBe(0)
  })

  it("no admite personas extra si la ficha no lo permite", () => {
    expect(clampExtraPeople({ format: "duo", extraPeopleOption: { allowed: false } }, 2)).toBe(0)
  })
})
