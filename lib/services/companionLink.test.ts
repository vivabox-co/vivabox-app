import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { makeCompanionToken, verifyCompanionToken } from "./companionLink"

const ID = "0b3555c0-1111-4222-8333-444455556666"
const OTHER = "9b3555c0-1111-4222-8333-444455556666"

describe("companion token", () => {
  const prev = process.env.CRON_SECRET
  beforeEach(() => {
    process.env.CRON_SECRET = "test-secret"
  })
  afterEach(() => {
    process.env.CRON_SECRET = prev
  })

  it("aller-retour : le jeton redonne l'id de réservation", () => {
    expect(verifyCompanionToken(makeCompanionToken(ID)!)).toBe(ID)
  })
  it("refuse un jeton falsifié ou d'une autre réservation", () => {
    const sig = makeCompanionToken(ID)!.split(".")[1]
    expect(verifyCompanionToken(`${OTHER}.${sig}`)).toBeNull()
    expect(verifyCompanionToken(`${ID}.${sig}x`)).toBeNull()
    expect(verifyCompanionToken(ID)).toBeNull()
    expect(verifyCompanionToken("")).toBeNull()
    expect(verifyCompanionToken("pas-un-uuid.abc")).toBeNull()
  })
  it("sans CRON_SECRET : rien n'est émis ni accepté", () => {
    const token = makeCompanionToken(ID)!
    delete process.env.CRON_SECRET
    expect(makeCompanionToken(ID)).toBeNull()
    expect(verifyCompanionToken(token)).toBeNull()
  })
})
