import { describe, expect, it } from "vitest"
import { extractHorarioRaw, formatExactHour, resolveSlotDisplay, buildHorarioSegment } from "./bookingSlot"

// Message réel de la réservation qui a déclenché ce travail : 3 dates
// proposées, l'équipe a confirmé la 1ère (samedi 28).
const MULTI =
  "Horario: Sáb 28 nov.: 11:00; Vie 27 nov.: 17:00; Lun 30 nov.: 17:00 · Personas: 1 · WhatsApp: +573105071089"

describe("resolveSlotDisplay", () => {
  it("garde uniquement l'heure de la date confirmée (jamais les 3 créneaux)", () => {
    expect(resolveSlotDisplay(MULTI, "2026-11-28")).toBe("11:00 a. m.")
    expect(resolveSlotDisplay(MULTI, "2026-11-27")).toBe("5:00 p. m.")
    expect(resolveSlotDisplay(MULTI, "2026-11-30")).toBe("5:00 p. m.")
  })

  it("ne devine rien si la date confirmée n'est pas dans les créneaux", () => {
    expect(resolveSlotDisplay(MULTI, "2026-12-05")).toBe("")
    expect(resolveSlotDisplay(MULTI, null)).toBe("")
  })

  it("tolère le mois abrégé avec ou sans point", () => {
    expect(resolveSlotDisplay("Horario: Sáb 28 nov: 09:30", "2026-11-28")).toBe("9:30 a. m.")
  })

  it("ne confond pas deux mois ayant le même numéro de jour", () => {
    const msg = "Horario: Sáb 5 dic.: 10:00; Vie 5 ene.: 15:00"
    expect(resolveSlotDisplay(msg, "2026-12-05")).toBe("10:00 a. m.")
    expect(resolveSlotDisplay(msg, "2027-01-05")).toBe("3:00 p. m.")
  })

  it("ne renvoie rien quand le bénéficiaire n'a donné aucune heure", () => {
    expect(resolveSlotDisplay("Horario: Sin hora preferida (flexible) · Personas: 2", "2026-11-28")).toBe("")
  })

  it("rend l'heure exacte confirmée par l'équipe", () => {
    expect(resolveSlotDisplay("Horario: 14:30 · Personas: 1", "2026-11-28")).toBe("2:30 p. m.")
  })

  it("garde le rendu indicatif des reprogrammations / alternatives", () => {
    expect(resolveSlotDisplay("Horario: Mañana (~09:00)", "2026-11-28")).toBe("Mañana · alrededor de las 9:00 a. m.")
    expect(resolveSlotDisplay("Horario: Tarde", "2026-11-28")).toBe("Tarde")
  })

  it("retourne vide sans segment Horario", () => {
    expect(resolveSlotDisplay("Personas: 1", "2026-11-28")).toBe("")
    expect(resolveSlotDisplay(null, "2026-11-28")).toBe("")
  })
})

describe("extractHorarioRaw", () => {
  it("s'arrête au prochain segment", () => {
    expect(extractHorarioRaw(MULTI)).toBe("Sáb 28 nov.: 11:00; Vie 27 nov.: 17:00; Lun 30 nov.: 17:00")
  })
})

describe("formatExactHour", () => {
  it("formate minuit, midi et le soir", () => {
    expect(formatExactHour("00:15")).toBe("12:15 a. m.")
    expect(formatExactHour("12:00")).toBe("12:00 p. m.")
    expect(formatExactHour("17:00")).toBe("5:00 p. m.")
  })

  it("rejette les heures invalides", () => {
    expect(formatExactHour("24:00")).toBeNull()
    expect(formatExactHour("abc")).toBeNull()
  })
})

describe("segment Menús", () => {
  it("ne fait pas partie de l'horaire", () => {
    expect(extractHorarioRaw("Horario: Sáb 19 dic.: 13:00 · Personas: 2 · Menús: 2× Res")).toBe("Sáb 19 dic.: 13:00")
  })
})

describe("buildHorarioSegment (reprogramación)", () => {
  it("se vuelve a leer en los 12 meses, sin año", () => {
    for (let month = 1; month <= 12; month++) {
      const iso = `2027-${String(month).padStart(2, "0")}-05`
      const segment = buildHorarioSegment(iso, "15:30")
      expect(segment).not.toContain("2027")
      expect(resolveSlotDisplay(`Horario: ${segment} · Personas: 2`, iso)).toBe("3:30 p. m.")
    }
  })

  it("sin hora", () => {
    const message = `Horario: ${buildHorarioSegment("2027-01-05", "")}`
    expect(message).toBe("Horario: Sin hora preferida (flexible)")
    expect(resolveSlotDisplay(message, "2027-01-05")).toBe("")
  })
})
