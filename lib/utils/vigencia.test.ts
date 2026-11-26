import { describe, expect, it } from "vitest"
import { addCalendarMonths, getVigenciaInfo } from "./vigencia"

describe("addCalendarMonths", () => {
  it("ne déborde pas sur le mois suivant (31 août + 6 mois = 28 février)", () => {
    const d = addCalendarMonths(new Date(2026, 7, 31), 6)
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2027, 1, 28])
  })
  it("année bissextile : 31 août 2027 + 6 mois = 29 février 2028", () => {
    const d = addCalendarMonths(new Date(2027, 7, 31), 6)
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2028, 1, 29])
  })
})

describe("getVigenciaInfo", () => {
  const purchase = new Date(2026, 0, 10, 12).toISOString() // expire le 10 juillet 2026
  it("actif loin de l'échéance", () => {
    expect(getVigenciaInfo(purchase, new Date(2026, 3, 1)).status).toBe("active")
  })
  it("urgent dans les 15 derniers jours, jour d'expiration inclus", () => {
    expect(getVigenciaInfo(purchase, new Date(2026, 5, 25)).status).toBe("urgent")
    const last = getVigenciaInfo(purchase, new Date(2026, 6, 10, 18))
    expect(last.daysRemaining).toBe(0)
    expect(last.status).toBe("urgent")
  })
  it("expiré le lendemain", () => {
    const info = getVigenciaInfo(purchase, new Date(2026, 6, 11))
    expect(info.daysRemaining).toBe(-1)
    expect(info.status).toBe("expired")
  })
})
