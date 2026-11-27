import { describe, expect, it } from "vitest"
import { buildCalendarLink, guessStartHour } from "./calendarLink"

describe("guessStartHour", () => {
  it("convertit les heures affichées en 12h", () => {
    expect(guessStartHour("5:00 p. m.")).toEqual({ hour: 17, minute: 0 })
    expect(guessStartHour("11:00 a. m.")).toEqual({ hour: 11, minute: 0 })
    expect(guessStartHour("12:30 p. m.")).toEqual({ hour: 12, minute: 30 })
    expect(guessStartHour("12:15 a. m.")).toEqual({ hour: 0, minute: 15 })
    expect(guessStartHour("Tarde · alrededor de las 2:00 p. m.")).toEqual({ hour: 14, minute: 0 })
  })

  it("garde les heures en 24h et les valeurs par défaut", () => {
    expect(guessStartHour("17:00")).toEqual({ hour: 17, minute: 0 })
    expect(guessStartHour("Tarde")).toEqual({ hour: 14, minute: 0 })
    expect(guessStartHour("")).toEqual({ hour: 9, minute: 0 })
  })
})

describe("buildCalendarLink", () => {
  it("place le rendez-vous du 28 nov. à 11h, fuseau Bogotá", () => {
    const url = new URL(buildCalendarLink("2026-11-28", "11:00 a. m.", "Masaje"))
    expect(url.searchParams.get("dates")).toBe("20261128T110000/20261128T130000")
    expect(url.searchParams.get("ctz")).toBe("America/Bogota")
  })
})
