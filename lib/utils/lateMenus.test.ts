import { describe, expect, it } from "vitest"
import { lateMenus } from "./lateMenus"

const booking = {
  status: "confirmed",
  requested_date: "2026-12-15",
  message: "Horario: 19:00 · Personas: 2 · WhatsApp: +570000000000",
  guest_details: null,
}
const before = Date.parse("2026-12-15T11:59:00-05:00")

describe("lateMenus", () => {
  it("propose le choix sur une réservation confirmée sans menu", () => {
    expect(lateMenus(booking, true, before)).toEqual({ people: 2, date: "2026-12-15" })
  })

  it("ferme à midi, heure de Bogotá, le jour même", () => {
    expect(lateMenus(booking, true, Date.parse("2026-12-15T12:00:00-05:00"))).toBeNull()
  })

  it("ne propose rien hors de ce cas", () => {
    expect(lateMenus(booking, false, before)).toBeNull()
    expect(lateMenus({ ...booking, status: "requested" }, true, before)).toBeNull()
    expect(lateMenus({ ...booking, guest_details: { menus: [{ id: "res" }] } }, true, before)).toBeNull()
    expect(lateMenus({ ...booking, message: "Horario: 19:00" }, true, before)).toBeNull()
  })
})
