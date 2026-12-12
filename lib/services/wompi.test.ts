import { afterEach, describe, expect, it, vi } from "vitest"
import { isOnlinePaymentAvailable } from "./wompi"

function env(publicKey: string, secret: string, vercel: string) {
  vi.stubEnv("NEXT_PUBLIC_WOMPI_PUBLIC_KEY", publicKey)
  vi.stubEnv("WOMPI_INTEGRITY_SECRET", secret)
  vi.stubEnv("VERCEL_ENV", vercel)
}

describe("isOnlinePaymentAvailable", () => {
  afterEach(() => vi.unstubAllEnvs())

  it("sin claves no hay pago en línea", () => {
    env("", "", "production")
    expect(isOnlinePaymentAvailable()).toBe(false)
  })

  it("en producción exige una clave de producción", () => {
    env("pub_test_x", "s", "production")
    expect(isOnlinePaymentAvailable()).toBe(false)
    env("pub_prod_x", "s", "production")
    expect(isOnlinePaymentAvailable()).toBe(true)
  })

  it("fuera de producción acepta claves de prueba", () => {
    env("pub_test_x", "s", "preview")
    expect(isOnlinePaymentAvailable()).toBe(true)
  })
})
