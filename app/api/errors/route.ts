import { NextResponse } from "next/server"
import { clean, recordError } from "@/lib/services/errorAlert"

// Blocages signalés par le navigateur (voir lib/utils/reportError). Public :
// on peut être bloqué avant d'avoir une session. Plafonds et champs tronqués
// dans lib/services/errorAlert.
export async function POST(req: Request) {
  const raw = await req.text()
  if (raw.length > 4000) return NextResponse.json({ success: false, error: "INVALID_INPUT" }, { status: 400 })

  let body: Record<string, unknown>
  try {
    body = JSON.parse(raw)
  } catch {
    return NextResponse.json({ success: false, error: "INVALID_INPUT" }, { status: 400 })
  }

  const where = clean(body?.where, 100)
  const code = clean(body?.code, 60)
  if (!where || !code) return NextResponse.json({ success: false, error: "INVALID_INPUT" }, { status: 400 })

  const occurred = new Date(clean(body.occurredAt, 40))
  const age = Date.now() - occurred.getTime()

  await recordError(req, {
    source: "client",
    where,
    code,
    detail: clean(body.detail, 500),
    page: clean(body.page, 200),
    bookingId: clean(body.bookingId, 36) || undefined,
    occurredAt: age >= 0 && age < 7 * 24 * 60 * 60 * 1000 ? occurred.toISOString() : undefined,
  })

  return NextResponse.json({ success: true })
}
