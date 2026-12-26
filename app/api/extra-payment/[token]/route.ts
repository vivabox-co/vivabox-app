import { NextRequest, NextResponse } from "next/server"
import { getSupabase } from "@/lib/services/supabase"
import { checkRateLimit, getClientIp } from "@/lib/utils/rateLimit"
import { reportServerError } from "@/lib/services/errorAlert"
import { loadExtraPaymentView, verifyExtraPaymentToken } from "@/lib/services/extraPayment"
import { APP_URL } from "@/lib/constants/site"

// Routes publiques (voir proxy.ts) : le jeton du lien est l'autorisation.

// Le site porte les clés Wompi et reçoit le webhook : c'est lui qui signe et
// vérifie le paiement. Aucune clé Wompi dans cette app.
const SITE_URL = (process.env.SITE_URL || "https://www.vivabox.com.co").replace(/\/$/, "")

async function allowed(req: NextRequest) {
  return checkRateLimit(getSupabase(), `ip:${getClientIp(req)}`, "extra_payment", 120, 15)
}

async function askSite(body: Record<string, string>): Promise<Record<string, unknown>> {
  const res = await fetch(`${SITE_URL}/api/checkout/surplus`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  })
  return (await res.json()) as Record<string, unknown>
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    if (!(await allowed(req))) return NextResponse.json({ success: false, error: "TOO_MANY_ATTEMPTS" }, { status: 429 })
    const bookingId = verifyExtraPaymentToken((await params).token)
    const loaded = bookingId ? await loadExtraPaymentView(getSupabase(), bookingId) : null
    if (!loaded) return NextResponse.json({ success: false, error: "INVALID_LINK" }, { status: 404 })
    return NextResponse.json({ success: true, data: loaded.view })
  } catch (error) {
    reportServerError(req, "EXTRA PAYMENT GET ERROR", error)
    return NextResponse.json({ success: false, error: "SERVER_ERROR" }, { status: 500 })
  }
}

// - report : « Ya hice el pago » (Bre-B). Ne valide rien, l'équipe vérifie.
// - wompi  : prépare le widget Wompi (tarjeta, Nequi, PSE).
// - verify : retour du widget ; le webhook du site reste la source de vérité.
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    if (!(await allowed(req))) return NextResponse.json({ success: false, error: "TOO_MANY_ATTEMPTS" }, { status: 429 })
    const { token } = await params
    const bookingId = verifyExtraPaymentToken(token)
    if (!bookingId) return NextResponse.json({ success: false, error: "INVALID_LINK" }, { status: 404 })

    const body = await req.json().catch(() => ({}))
    const supabase = getSupabase()

    if (body.action === "verify") {
      if (typeof body.transactionId !== "string" || !/^[\w-]{5,100}$/.test(body.transactionId)) {
        return NextResponse.json({ success: false, error: "INVALID_INPUT" })
      }
      const result = await askSite({ action: "verify", transactionId: body.transactionId })
      if (result.ok !== true) {
        reportServerError(req, "EXTRA PAYMENT VERIFY ERROR", result.error)
        return NextResponse.json({ success: false, error: "VERIFY_FAILED" })
      }
      return NextResponse.json({ success: true, status: result.status })
    }

    const loaded = await loadExtraPaymentView(supabase, bookingId)
    const request = loaded?.request
    if (!request || request.status !== "pending") return NextResponse.json({ success: false, error: "NOT_PENDING" })

    if (body.action === "report") {
      const { data, error } = await supabase.rpc("extra_payment_report", { p_id: request.id })
      if (error) throw new Error(error.message)
      if (data === "closed") return NextResponse.json({ success: false, error: "NOT_PENDING" })
      return NextResponse.json({ success: true })
    }

    if (body.action === "wompi") {
      const result = await askSite({ action: "start", requestId: request.id })
      if (result.ok !== true) {
        reportServerError(req, "EXTRA PAYMENT WOMPI ERROR", result.error)
        return NextResponse.json({ success: false, error: "PAYMENT_UNAVAILABLE" })
      }
      return NextResponse.json({
        success: true,
        wompi: { ...(result.wompi as Record<string, unknown>), redirectUrl: `${APP_URL}/pago-extra/${token}` },
      })
    }

    return NextResponse.json({ success: false, error: "INVALID_ACTION" }, { status: 400 })
  } catch (error) {
    reportServerError(req, "EXTRA PAYMENT POST ERROR", error)
    return NextResponse.json({ success: false, error: "SERVER_ERROR" }, { status: 500 })
  }
}
