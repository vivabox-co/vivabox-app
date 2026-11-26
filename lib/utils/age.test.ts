import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { ageFromBirthDate, isMinorBirthDate, parseIsoBirthDate, toIsoBirthDate } from "./age"

// "Aujourd'hui" figé : 15 juin 2026, midi à Bogota (UTC-5, sans changement d'heure).
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date("2026-06-15T17:00:00Z"))
})
afterEach(() => vi.useRealTimers())

describe("toIsoBirthDate", () => {
  it("assemble et complète les zéros", () => {
    expect(toIsoBirthDate("5", "3", "1990")).toBe("1990-03-05")
  })
  it("refuse une date inexistante, future ou trop ancienne", () => {
    expect(toIsoBirthDate("31", "2", "2000")).toBeNull()
    expect(toIsoBirthDate("1", "1", "2027")).toBeNull()
    expect(toIsoBirthDate("1", "1", "1899")).toBeNull()
  })
  it("refuse les formats invalides", () => {
    expect(toIsoBirthDate("ab", "3", "1990")).toBeNull()
    expect(toIsoBirthDate("5", "3", "90")).toBeNull()
  })
})

describe("parseIsoBirthDate", () => {
  it("accepte une date valide, y compris le 29 février bissextile", () => {
    expect(parseIsoBirthDate("2000-02-29")).toBe("2000-02-29")
  })
  it("refuse le 29 février non bissextile et les non-chaînes", () => {
    expect(parseIsoBirthDate("2001-02-29")).toBeNull()
    expect(parseIsoBirthDate(20000101)).toBeNull()
    expect(parseIsoBirthDate("2000/01/01")).toBeNull()
  })
  it("refuse demain mais accepte aujourd'hui", () => {
    expect(parseIsoBirthDate("2026-06-16")).toBeNull()
    expect(parseIsoBirthDate("2026-06-15")).toBe("2026-06-15")
  })
})

describe("âge et majorité", () => {
  it("compte l'anniversaire seulement une fois passé", () => {
    expect(ageFromBirthDate("2008-06-15")).toBe(18)
    expect(ageFromBirthDate("2008-06-16")).toBe(17)
  })
  it("mineur jusqu'à la veille des 18 ans", () => {
    expect(isMinorBirthDate("2008-06-16")).toBe(true)
    expect(isMinorBirthDate("2008-06-15")).toBe(false)
  })
})
