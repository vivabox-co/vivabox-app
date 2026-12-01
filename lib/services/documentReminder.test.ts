import { describe, expect, it } from "vitest"
import { buildDocumentReminderContent, documentIssues, tomorrowBogota } from "./documentReminder"
import type { GuestDetails } from "@/lib/constants/bookingFields"

const base: GuestDetails = { consentAt: "2026-11-30T00:00:00Z", document: { type: "CC", number: "1020345678" } }

describe("documentIssues", () => {
  it("rien à signaler : pas de rappel", () => {
    expect(documentIssues(null)).toEqual([])
    expect(documentIssues(base)).toEqual([])
    expect(
      documentIssues({ ...base, companion: { document: { type: "CC", number: "80123456" } } }),
    ).toEqual([])
  })
  it("accompagnant non renseigné ou à vérifier", () => {
    expect(documentIssues({ ...base, companion: {} })).toEqual(["companion_missing"])
    expect(
      documentIssues({ ...base, companion: { document: { type: "CC", number: "12", verify: true } } }),
    ).toEqual(["companion_verify"])
  })
  it("titulaire à vérifier", () => {
    expect(documentIssues({ ...base, document: { type: "CC", number: "12", verify: true } })).toEqual(["owner_verify"])
  })
})

describe("buildDocumentReminderContent", () => {
  it("mentionne l'accompagnant et rassure sur le jour J", () => {
    const c = buildDocumentReminderContent(["companion_missing"], "Spa", "2026-12-01", "https://x/y")
    expect(c.paragraphs.join(" ")).toMatch(/acompañante/)
    expect(c.paragraphs.join(" ")).toMatch(/se realiza igual/)
  })
})

describe("tomorrowBogota", () => {
  it("décale d'un jour sur l'heure de Bogotá", () => {
    // 2026-11-30 03:00 UTC = 29 nov 22:00 à Bogotá → demain = 30 nov
    expect(tomorrowBogota(new Date("2026-11-30T03:00:00Z"))).toBe("2026-11-30")
    expect(tomorrowBogota(new Date("2026-11-30T15:00:00Z"))).toBe("2026-12-01")
  })
})
