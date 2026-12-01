import { describe, expect, it } from "vitest"
import { isLowRating, parseReviewInput } from "./reviewInput"

describe("parseReviewInput", () => {
  it("accepte une note seule (étape 1)", () => {
    expect(parseReviewInput({ rating: 5 })).toEqual({ ok: true, data: { rating: 5 } })
  })

  it("accepte les étapes suivantes sans note", () => {
    expect(parseReviewInput({ reasons: ["lugar", "atencion"] })).toEqual({
      ok: true,
      data: { reasons: ["lugar", "atencion"] },
    })
    expect(parseReviewInput({ vivaboxEase: "easy" })).toEqual({ ok: true, data: { vivaboxEase: "easy" } })
  })

  it("refuse une note hors 1-5 ou non entière", () => {
    for (const rating of [0, 6, -1, 2.5, "5", null, NaN]) {
      expect(parseReviewInput({ rating }).ok).toBe(false)
    }
  })

  it("refuse un motif inconnu ou un type incorrect", () => {
    expect(parseReviewInput({ reasons: ["precio"] }).ok).toBe(false)
    expect(parseReviewInput({ reasons: "lugar" }).ok).toBe(false)
    expect(parseReviewInput({ reasons: [1] }).ok).toBe(false)
  })

  it("dédoublonne les motifs", () => {
    expect(parseReviewInput({ reasons: ["lugar", "lugar"] })).toEqual({ ok: true, data: { reasons: ["lugar"] } })
  })

  it("refuse une valeur vivaboxEase inconnue, accepte null", () => {
    expect(parseReviewInput({ vivaboxEase: "meh" }).ok).toBe(false)
    expect(parseReviewInput({ vivaboxEase: null })).toEqual({ ok: true, data: { vivaboxEase: null } })
  })

  it("nettoie et plafonne le commentaire, vide devient null", () => {
    const long = "a".repeat(1500)
    const parsed = parseReviewInput({ comment: `  ${long}  ` })
    expect(parsed.ok && parsed.data.comment?.length).toBe(1000)
    expect(parseReviewInput({ comment: "   " })).toEqual({ ok: true, data: { comment: null } })
    expect(parseReviewInput({ comment: 12 }).ok).toBe(false)
  })

  it("refuse wantsContact non booléen", () => {
    expect(parseReviewInput({ wantsContact: "yes" }).ok).toBe(false)
    expect(parseReviewInput({ wantsContact: true })).toEqual({ ok: true, data: { wantsContact: true } })
  })

  it("refuse un corps vide ou qui n'est pas un objet", () => {
    for (const body of [{}, null, undefined, [], "x", 3]) {
      expect(parseReviewInput(body).ok).toBe(false)
    }
  })

  it("ignore les champs inconnus au lieu de les enregistrer", () => {
    expect(parseReviewInput({ rating: 4, admin: true })).toEqual({ ok: true, data: { rating: 4 } })
  })
})

describe("isLowRating", () => {
  it("déclenche l'alerte à 1 et 2 seulement", () => {
    expect([1, 2, 3, 4, 5].map(isLowRating)).toEqual([true, true, false, false, false])
  })
})
