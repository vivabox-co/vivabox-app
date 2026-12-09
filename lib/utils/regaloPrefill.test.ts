import { describe, expect, it } from "vitest"
import { splitName } from "./regaloPrefill"

describe("splitName", () => {
  it.each([
    ["Juan Lotero", "Juan", "Lotero"],
    ["  Juan   Pérez Gómez ", "Juan", "Pérez Gómez"],
    ["Juan Carlos Pérez Gómez", "Juan Carlos", "Pérez Gómez"],
    ["Juan", "Juan", ""],
    ["", "", ""],
  ])("%s", (full, nombre, apellido) => {
    expect(splitName(full)).toEqual({ nombre, apellido })
  })
})
