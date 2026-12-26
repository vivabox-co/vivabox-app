import type { NextRequest } from "next/server"
import { safeEqualSecret } from "./secretCompare"

/** Appel serveur à serveur (Raoul, vivabox-operativo) : en-tête x-internal-secret. */
export function hasInternalSecret(req: NextRequest): boolean {
  return safeEqualSecret(req.headers.get("x-internal-secret"), process.env.INTERNAL_API_SECRET)
}
