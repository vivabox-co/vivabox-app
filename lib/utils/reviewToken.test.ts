import { createHmac } from "node:crypto"
import { describe, expect, it } from "vitest"
import { signReviewToken, verifyReviewToken } from "./reviewToken"

const ID = "6f1c2f0e-0c5b-4a43-9a43-0b6d2a8f1e11"
const OTHER = "11111111-2222-4333-8444-555555555555"

describe("reviewToken", () => {
  it("signe et vérifie un jeton, de façon déterministe", () => {
    const t = signReviewToken(ID, "s3cret")
    expect(t).toMatch(new RegExp(`^${ID}\\.`))
    expect(signReviewToken(ID, "s3cret")).toBe(t)
    expect(verifyReviewToken(t!, "s3cret")).toBe(ID)
  })

  it("refuse un autre secret, une signature falsifiée ou un autre id", () => {
    const t = signReviewToken(ID, "s3cret")!
    expect(verifyReviewToken(t, "autre")).toBeNull()
    expect(verifyReviewToken(t.slice(0, -2) + "xx", "s3cret")).toBeNull()
    expect(verifyReviewToken(`${OTHER}.${t.split(".")[1]}`, "s3cret")).toBeNull()
  })

  it("refuse tout sans secret configuré", () => {
    expect(signReviewToken(ID, null)).toBeNull()
    expect(verifyReviewToken(`${ID}.abc`, null)).toBeNull()
  })

  it("refuse les entrées mal formées", () => {
    expect(verifyReviewToken("", "s")).toBeNull()
    expect(verifyReviewToken("pas-un-jeton", "s")).toBeNull()
    expect(verifyReviewToken("pas-uuid.abc", "s")).toBeNull()
    expect(verifyReviewToken("x".repeat(200), "s")).toBeNull()
    expect(signReviewToken("pas-uuid", "s")).toBeNull()
  })

  it("n'accepte pas un jeton d'un autre lien (autre préfixe de domaine)", () => {
    const foreign = createHmac("sha256", "companion-link:s3cret").update(ID).digest("base64url")
    expect(verifyReviewToken(`${ID}.${foreign}`, "s3cret")).toBeNull()
  })
})
