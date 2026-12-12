// Signale au serveur un blocage vu par le bénéficiaire (POST /api/errors).
// Le rapport est d'abord gardé sur le téléphone : si c'est le réseau qui a
// lâché, il repart au retour de la connexion ou à la prochaine ouverture.

const QUEUE_KEY = "vb_error_queue"
const MAX_QUEUED = 10
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

// Réponses normales que la personne corrige elle-même : pas d'alerte.
const EXPECTED_CODES = new Set([
  "INVALID",
  "EXPIRED",
  "ALREADY_ACTIVATED",
  "INVALID_EMAIL",
  "EMAIL_MISMATCH",
  "CONSENT_REQUIRED",
  "INVALID_BIRTHDATE",
  "GUARDIAN_REQUIRED",
  "INVALID_GUARDIAN_EMAIL",
  "GUARDIAN_SAME_EMAIL",
  "TOO_MANY_ATTEMPTS",
  "TOO_SOON",
  "NOT_PENDING",
  "ALREADY_PAID",
  "ALREADY_DECIDED",
  "ALREADY_REVIEWED",
])

type Queued = {
  where: string
  code: string
  detail?: string
  page: string
  bookingId?: string
  occurredAt: string
}

// Les liens reçus par email portent un jeton dans l'adresse : jamais envoyé.
export function redactPath(path: string): string {
  return path.replace(/^\/(adulto|acompanante|opinion|r)\/[^/]+/, "/$1/…")
}

function readQueue(): Queued[] {
  try {
    const list = JSON.parse(localStorage.getItem(QUEUE_KEY) ?? "[]")
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

function writeQueue(list: Queued[]): void {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(list.slice(-MAX_QUEUED)))
  } catch {
    // Stockage indisponible : le rapport est perdu si l'envoi échoue.
  }
}

function send(report: Queued): Promise<Response> {
  return fetch("/api/errors", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(report),
    keepalive: true,
  })
}

let flushing = false

export async function flushErrorReports(): Promise<void> {
  if (flushing) return
  flushing = true
  try {
    for (let next = readQueue()[0]; next; next = readQueue()[0]) {
      if (Date.now() - new Date(next.occurredAt).getTime() < MAX_AGE_MS) {
        const res = await send(next)
        if (res.status >= 500) break
      }
      writeQueue(readQueue().slice(1))
    }
  } catch {
    // Toujours hors ligne : on réessaiera.
  } finally {
    flushing = false
  }
}

export function reportError(
  where: string,
  code: string | null | undefined,
  extra: { bookingId?: string; detail?: unknown } = {}
): void {
  const errorCode = code || "UNKNOWN"
  if (typeof window === "undefined" || EXPECTED_CODES.has(errorCode)) return

  const { detail } = extra
  const text = detail instanceof Error ? `${detail.name}: ${detail.message}` : typeof detail === "string" ? detail : ""
  const report: Queued = {
    where,
    code: errorCode,
    detail: navigator.onLine ? text : `${text} (téléphone hors ligne)`.trim(),
    page: redactPath(window.location.pathname),
    bookingId: extra.bookingId,
    occurredAt: new Date().toISOString(),
  }

  writeQueue([...readQueue(), report])
  void flushErrorReports()
}
