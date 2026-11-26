import type { SupabaseClient } from "@supabase/supabase-js"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const send = vi.fn()
vi.mock("resend", () => ({
  Resend: class {
    emails = { send }
  },
}))

import { raiseAlert } from "./securityAlert"

function fakeSupabase(opts: { rateAllowed: boolean }) {
  const insert = vi.fn<(row: Record<string, unknown>) => Promise<{ error: unknown }>>(async () => ({ error: null }))
  const rpc = vi.fn(async () => ({ data: opts.rateAllowed, error: null }))
  const client = { from: vi.fn(() => ({ insert })), rpc }
  return { client: client as unknown as SupabaseClient, insert }
}

function req(path = "/wp-login.php", headers: Record<string, string> = {}) {
  return new Request(`https://app.vivabox.test${path}`, {
    headers: { "x-forwarded-for": "1.2.3.4, 9.9.9.9", "user-agent": "bot/1.0", ...headers },
  })
}

beforeEach(() => {
  send.mockReset()
  send.mockResolvedValue({ error: null })
  vi.stubEnv("VERCEL_ENV", "")
  vi.spyOn(console, "warn").mockImplementation(() => {})
  vi.spyOn(console, "error").mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe("raiseAlert", () => {
  it("logs the event with an id and sends a minimal email naming the app", async () => {
    const { client, insert } = fakeSupabase({ rateAllowed: true })
    await raiseAlert(client, req(), "honey_route")

    expect(insert.mock.calls[0][0]).toMatchObject({ event_type: "honey_route", ip: "1.2.3.4", path: "/wp-login.php" })
    const id = String(insert.mock.calls[0][0].id)
    expect(id).toMatch(/^[0-9a-f-]{36}$/)

    const { subject, html, text } = send.mock.calls[0][0]
    expect(subject).toBe("🚨 [APPBEN·DEV] Piège — route piège")
    expect(html).toContain(id.slice(0, 8))
    expect(text).toContain("App: appben")
  })

  it("drops the env tag in production", async () => {
    vi.stubEnv("VERCEL_ENV", "production")
    const { client } = fakeSupabase({ rateAllowed: true })
    await raiseAlert(client, req(), "honey_code", { target: "VIVA-FAKE" })
    expect(send.mock.calls[0][0].subject).toBe("🚨 [APPBEN] Piège — code appât")
  })

  it("keeps everything the attacker controls out of the email", async () => {
    const { client } = fakeSupabase({ rateAllowed: true })
    await raiseAlert(client, req("/api/admin/<img onerror=1>", { "user-agent": "<script>alert(1)</script>" }), "honey_code", {
      target: "SECRET-CODE-123",
      note: "some-note",
    })

    const { subject, html, text } = send.mock.calls[0][0]
    for (const secret of ["1.2.3.4", "9.9.9.9", "<script>", "alert(1)", "onerror", "SECRET-CODE-123", "some-note", "/api/admin"]) {
      expect(html).not.toContain(secret)
      expect(text).not.toContain(secret)
      expect(subject).not.toContain(secret)
    }
  })

  it("sends nothing once the rate limits are exceeded, and never throws", async () => {
    const { client, insert } = fakeSupabase({ rateAllowed: false })
    await expect(raiseAlert(client, req(), "honey_route")).resolves.toBeUndefined()
    expect(insert).not.toHaveBeenCalled()
    expect(send).not.toHaveBeenCalled()
  })
})
