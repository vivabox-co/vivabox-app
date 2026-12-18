import { describe, expect, it } from "vitest"
import { createScanConsensus } from "./scanConsensus"

describe("createScanConsensus", () => {
  it("n'accepte pas une lecture isolée", () => {
    const c = createScanConsensus()
    expect(c.push("VIVAK7M29QXD")).toBeNull()
  })

  it("accepte à la deuxième lecture identique de suite", () => {
    const c = createScanConsensus()
    c.push("VIVAK7M29QXD")
    expect(c.push("VIVAK7M29QXD")).toBe("VIVAK7M29QXD")
  })

  it("refuse deux lectures différentes de suite", () => {
    const c = createScanConsensus()
    c.push("VIVAK7M29QXD")
    expect(c.push("VIVAK7M29QXE")).toBeNull()
    expect(c.push("VIVAK7M29QXF")).toBeNull()
  })

  it("une lecture vide au milieu remet le compteur à zéro", () => {
    const c = createScanConsensus()
    c.push("VIVAK7M29QXD")
    c.push(null)
    expect(c.push("VIVAK7M29QXD")).toBeNull()
    expect(c.push("VIVAK7M29QXD")).toBe("VIVAK7M29QXD")
  })

  it("repart de zéro quand le code change", () => {
    const c = createScanConsensus()
    c.push("VIVAAAAAAAAA")
    c.push("VIVAK7M29QXD")
    expect(c.push("VIVAK7M29QXD")).toBe("VIVAK7M29QXD")
  })

  it("respecte un nombre de lectures requis plus élevé", () => {
    const c = createScanConsensus(3)
    c.push("VIVAK7M29QXD")
    expect(c.push("VIVAK7M29QXD")).toBeNull()
    expect(c.push("VIVAK7M29QXD")).toBe("VIVAK7M29QXD")
  })

  it("reset() efface la série en cours", () => {
    const c = createScanConsensus()
    c.push("VIVAK7M29QXD")
    c.reset()
    expect(c.push("VIVAK7M29QXD")).toBeNull()
  })
})
