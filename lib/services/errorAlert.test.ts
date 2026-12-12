import { beforeEach, describe, expect, it, vi } from "vitest"

const send = vi.fn(async (_mail: Record<string, string>) => ({ error: null }))
const insert = vi.fn(async (_row: Record<string, unknown>) => ({ error: null as unknown }))
// Comme check_rate_limit : compte les passages par (identifiant, action).
let counts: Map<string, number>
let rpcDown = false

vi.mock("./supabase", () => ({
  getSupabase: () => ({
    from: () => ({ insert }),
    rpc: async (_fn: string, p: { p_identifier: string; p_action: string; p_max_attempts: number }) => {
      if (rpcDown) return { data: null, error: { message: "panne" } }
      const key = `${p.p_identifier}|${p.p_action}`
      const n = (counts.get(key) ?? 0) + 1
      counts.set(key, n)
      return { data: n <= p.p_max_attempts, error: null }
    },
  }),
}))
vi.mock("./email", () => ({
  getResend: () => ({ emails: { send } }),
  escapeHtml: (s: string) => s.replace(/</g, "&lt;"),
}))
vi.mock("./beneficiaryEmail", () => ({ FROM: "from@test", REPLY_TO: "team@test" }))

import { recordError, resetLocalLimits } from "./errorAlert"

const req = () => new Request("https://app.test/api/errors", { headers: { "x-real-ip": "1.2.3.4" } })

beforeEach(() => {
  counts = new Map()
  rpcDown = false
  resetLocalLimits()
  send.mockClear()
  insert.mockClear()
  insert.mockResolvedValue({ error: null })
})

describe("recordError", () => {
  it("enregistre le blocage et envoie un email avec la cause", async () => {
    await recordError(req(), { source: "client", where: "Envoi de la réservation", code: "NETWORK_ERROR", detail: "<b>coupé</b>" })
    expect(insert).toHaveBeenCalledOnce()
    expect(send).toHaveBeenCalledOnce()
    expect(send.mock.calls[0][0].to).toBe("team@test")
    expect(send.mock.calls[0][0].html).toContain("&lt;b>coupé")
  })

  it("ne renvoie pas d'email pour le même blocage, mais garde chaque ligne", async () => {
    const report = { source: "client" as const, where: "Suivi", code: "NETWORK_ERROR" }
    await recordError(req(), report)
    await recordError(req(), report)
    expect(insert).toHaveBeenCalledTimes(2)
    expect(send).toHaveBeenCalledOnce()
  })

  it("un seul email quand le serveur puis le téléphone signalent la même panne", async () => {
    await recordError(req(), { source: "server", where: "BOOKING GET ERROR", code: "SERVER_ERROR", detail: "timeout" })
    await recordError(req(), { source: "client", where: "Suivi", code: "SERVER_ERROR" })
    expect(send).toHaveBeenCalledOnce()
  })

  it("n'inonde pas la boîte quand la base est en panne", async () => {
    rpcDown = true
    vi.spyOn(console, "error").mockImplementation(() => {})
    for (let i = 0; i < 5; i++) await recordError(req(), { source: "server", where: "BOOKING GET ERROR", code: "SERVER_ERROR" })
    expect(send).toHaveBeenCalledOnce()
    vi.restoreAllMocks()
  })

  it("limite les emails qu'une même adresse peut déclencher", async () => {
    for (let i = 0; i < 12; i++) await recordError(req(), { source: "client", where: `inventé ${i}`, code: "X" })
    expect(send).toHaveBeenCalledTimes(5)
  })

  it("envoie l'email même si la table n'existe pas", async () => {
    insert.mockResolvedValue({ error: { message: "relation does not exist" } })
    await recordError(req(), { source: "client", where: "Activation", code: "UNKNOWN" })
    expect(send).toHaveBeenCalledOnce()
  })
})
