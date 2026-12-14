import { describe, expect, it } from "vitest"
import { getClosedWeekdays, getTimeSlots, SCHEDULES, type Bookable } from "./openingHours"
import { parseDurationMinutes } from "@/lib/format/duration"

const exp = (id: string, extra: Partial<Bookable> = {}): Bookable => ({
  id,
  category: "gastro",
  activity_key: "dining",
  durationMin: 120,
  ...extra,
})

// Semaine de référence : dimanche 13/12/2026 → samedi 19/12/2026.
const SUN = "2026-12-13"
const TUE = "2026-12-15"
const WED = "2026-12-16"
const THU = "2026-12-17"
const SAT = "2026-12-19"

describe("horaires de réservation", () => {
  it("ne propose jamais un restaurant le matin, et s'arrête avant la fermeture", () => {
    expect(getTimeSlots(exp("GAS-BOG-002"), THU)).toEqual([
      "12:30", "13:00", "13:30",
      "18:00", "18:30", "19:00", "19:30", "20:00", "20:30",
    ])
    expect(getTimeSlots(exp("GAS-BOG-002"), TUE)[0]).toBe("18:00")
  })

  it("signale les jours fermés", () => {
    expect(getClosedWeekdays(exp("GAS-BOG-002"))).toEqual([0])
    expect(getTimeSlots(exp("GAS-BOG-002"), SUN)).toEqual([])
    expect(getClosedWeekdays(exp("BIE-BOG-001"))).toEqual([3])
    expect(getClosedWeekdays(exp("AVE-BOG-003"))).toEqual([1, 2, 3, 4, 5])
  })

  it("retire les créneaux exclus par le prestataire", () => {
    const slots = getTimeSlots(exp("BIE-BOG-001"), SAT)
    expect(slots).not.toContain("10:00")
    expect(slots).not.toContain("11:30")
    expect(slots).toContain("10:30")
    expect(getTimeSlots(exp("BIE-BOG-001"), WED)).toEqual([])
  })

  it("donne l'heure de séance au théâtre et l'arrivée pour un séjour", () => {
    expect(getTimeSlots(exp("CUL-BOG-002"), THU)).toEqual(["20:00"])
    expect(getTimeSlots(exp("CUL-BOG-002"), SUN)).toEqual(["16:00"])
    const stay = getTimeSlots(exp("EST-COR-001", { durationMin: 1440 }), THU)
    expect(stay[0]).toBe("15:00")
    expect(stay[stay.length - 1]).toBe("19:00")
  })

  it("applique la plage par type à une expérience inconnue", () => {
    expect(getTimeSlots(exp("NEW-001"), THU)[0]).toBe("12:00")
    expect(getTimeSlots(exp("NEW-002", { activity_key: "massage", category: "bienestar" }), THU)[0]).toBe("10:00")
    expect(getTimeSlots(exp("NEW-003", { category: "estancias" }), THU)[0]).toBe("15:00")
  })

  it("garde l'ouverture quand l'activité dépasse la plage", () => {
    expect(getTimeSlots(exp("GAS-BOG-008", { durationMin: 180 }), THU)).toContain("18:30")
  })

  it("a au moins un jour ouvert et des plages cohérentes pour chaque expérience", () => {
    for (const [id, schedule] of Object.entries(SCHEDULES)) {
      expect(getClosedWeekdays(exp(id)).length, id).toBeLessThan(7)
      if (schedule.kind === "fixed") continue
      expect(schedule.week, id).toHaveLength(7)
      for (const [from, to] of schedule.week.flat()) expect(from < to, `${id} ${from}-${to}`).toBe(true)
    }
  })
})

describe("durée du sheet", () => {
  it("lit « H:MM » et les minutes", () => {
    expect(parseDurationMinutes("2:00")).toBe(120)
    expect(parseDurationMinutes("0:30")).toBe(30)
    expect(parseDurationMinutes("90")).toBe(90)
    expect(parseDurationMinutes("")).toBeUndefined()
  })
})
