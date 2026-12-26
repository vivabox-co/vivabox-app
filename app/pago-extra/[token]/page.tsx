"use client"

import { useCallback, useEffect, useState } from "react"
import { useParams, useSearchParams } from "next/navigation"
import Script from "next/script"
import { ArrowLeft, Check, Copy, CreditCard, Loader2, MessageCircle, QrCode } from "lucide-react"
import { MANUAL_PAYMENT } from "@/lib/constants/manualPayment"
import { whatsappLink } from "@/lib/constants/whatsapp"
import { formatDeadline } from "@/lib/utils/formatDeadline"
import { formatLocalDate } from "@/lib/utils/formatLocalDate"
import { formatPrice } from "@/lib/utils/formatPrice"
import { reportError } from "@/lib/utils/reportError"
import type { ExtraPaymentView } from "@/lib/services/extraPayment"

declare global {
  interface Window {
    WidgetCheckout?: new (config: {
      currency: string
      amountInCents: number
      reference: string
      publicKey: string
      redirectUrl: string
      signature: { integrity: string }
    }) => { open: (callback: (result: { transaction?: { id: string } }) => void) => void }
  }
}

const WHERE = "Paiement des personnes en plus"
const POLL_MS = 20_000

// Paiement des personnes en plus, même choix que le checkout du site : Bre-B
// d'abord (recommandé), Wompi ensuite. Sans session : le lien peut être passé
// à la personne qui paie.
export default function PagoExtraPage() {
  const { token } = useParams() as { token: string }
  const returnedTx = useSearchParams().get("id")
  const [view, setView] = useState<ExtraPaymentView | null>(null)
  const [failure, setFailure] = useState<"invalid" | "error" | null>(null)
  const [qrOpen, setQrOpen] = useState(false)
  const [widgetReady, setWidgetReady] = useState(false)
  const [busy, setBusy] = useState<"report" | "wompi" | null>(null)
  // Paiement Wompi en cours de validation chez Wompi (PSE, Nequi).
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const data = await fetch(`/api/extra-payment/${token}`).then((r) => r.json())
      if (data.success) {
        setView(data.data)
        setFailure(null)
        return
      }
      if (data.error === "SERVER_ERROR") reportError(WHERE, data.error)
      setFailure(data.error === "INVALID_LINK" ? "invalid" : "error")
    } catch (err) {
      reportError(WHERE, "NETWORK_ERROR", { detail: err })
      setFailure("error")
    }
  }, [token])

  const call = useCallback(
    (body: Record<string, string>) =>
      fetch(`/api/extra-payment/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }).then((r) => r.json()),
    [token],
  )

  const verify = useCallback(
    async (transactionId: string) => {
      setProcessing(true)
      try {
        const data = await call({ action: "verify", transactionId })
        if (data.success && data.status === "declined") {
          setError("No pudimos procesar tu pago. Puedes intentarlo de nuevo o pagar por Bre-B.")
          setProcessing(false)
        }
        // « pending » ou échec de lecture : le webhook finira le travail, la page se relit toute seule.
        if (data.success && data.status === "approved") setProcessing(false)
      } catch (err) {
        reportError(WHERE, "NETWORK_ERROR", { detail: err })
      }
      setBusy(null)
      await load()
    },
    [call, load],
  )

  useEffect(() => {
    // Retour PSE/Nequi : Wompi ajoute ?id=<transaction> à l'adresse de retour.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- premier chargement
    if (returnedTx) void verify(returnedTx)
    else void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // En attente d'une vérification : la page passe d'elle-même à « payé ».
  const waiting = view?.state === "reported" || (processing && view?.state === "pending")
  useEffect(() => {
    if (!waiting) return
    const t = setInterval(() => void load(), POLL_MS)
    return () => clearInterval(t)
  }, [waiting, load])

  async function reportTransfer() {
    if (busy) return
    setBusy("report")
    setError(null)
    try {
      const data = await call({ action: "report" })
      if (!data.success && data.error !== "NOT_PENDING") {
        reportError(WHERE, data.error)
        setError("No pudimos registrar tu aviso. Inténtalo de nuevo o escríbenos por WhatsApp.")
      } else {
        setQrOpen(false)
        await load()
      }
    } catch (err) {
      reportError(WHERE, "NETWORK_ERROR", { detail: err })
      setError("No pudimos conectar con el servidor. Revisa tu conexión e intenta de nuevo.")
    } finally {
      setBusy(null)
    }
  }

  async function payWithWompi() {
    if (busy || !widgetReady || !window.WidgetCheckout) return
    setBusy("wompi")
    setError(null)
    try {
      const data = await call({ action: "wompi" })
      if (!data.success) {
        reportError(WHERE, data.error)
        setError("No pudimos iniciar este pago. Intenta de nuevo o paga por Bre-B.")
        setBusy(null)
        if (data.error === "NOT_PENDING") await load()
        return
      }
      const { publicKey, currency, amountInCents, reference, signature, redirectUrl } = data.wompi
      const checkout = new window.WidgetCheckout({ currency, amountInCents, reference, publicKey, redirectUrl, signature: { integrity: signature } })
      checkout.open((result) => {
        // Fenêtre fermée sans payer : on reste sur le choix.
        if (!result?.transaction) setBusy(null)
        else void verify(result.transaction.id)
      })
    } catch (err) {
      reportError(WHERE, "NETWORK_ERROR", { detail: err })
      setError("No pudimos conectar con el servidor de pago. Revisa tu conexión e intenta de nuevo.")
      setBusy(null)
    }
  }

  const persons = view ? `${view.people} persona${view.people > 1 ? "s" : ""} extra` : ""
  const help = whatsappLink(`Hola Vivabox, necesito ayuda con el pago de personas extra${view?.reference ? ` (${view.reference})` : ""}.`)

  return (
    <div style={container}>
      <Script src="https://checkout.wompi.co/widget.js" strategy="afterInteractive" onReady={() => setWidgetReady(true)} />
      <div style={card}>
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG : next/image n'optimise pas les SVG */}
        <img src="/logo/LogoVivaboxSVG.svg" alt="Vivabox" style={logo} />

        {!view && !failure && <p style={text}>Cargando…</p>}

        {!view && failure === "invalid" && (
          <>
            <h1 style={title}>Este enlace no es válido</h1>
            <p style={text}>Ábrelo de nuevo desde el correo o el mensaje que recibiste.</p>
          </>
        )}

        {!view && failure === "error" && (
          <>
            <h1 style={title}>No pudimos cargar el pago</h1>
            <p style={text}>Revisa tu conexión e intenta de nuevo.</p>
            <button onClick={() => void load()} className="vb-btn-primary" style={primaryBtn}>Reintentar</button>
          </>
        )}

        {view?.state === "closed" && (
          <>
            <h1 style={title}>No hay nada por pagar</h1>
            <p style={text}>Esta reserva no tiene pagos pendientes.</p>
          </>
        )}

        {view?.state === "paid" && (
          <>
            <span style={okIcon}><Check size={26} strokeWidth={2.5} /></span>
            <h1 style={title}>¡Pago recibido!</h1>
            <p style={text}>
              Recibimos ${formatPrice(view.amount)} por {persons}. Todo listo para {view.experienceTitle}.
            </p>
          </>
        )}

        {view?.state === "reported" && (
          <>
            <h1 style={title}>Estamos verificando tu pago</h1>
            <p style={text}>
              Ya nos avisaste de la transferencia de ${formatPrice(view.amount)}. Te escribimos por correo apenas la confirmemos. Puedes cerrar esta página.
            </p>
          </>
        )}

        {view?.state === "pending" && processing && (
          <>
            <h1 style={title}>Tu pago está en proceso</h1>
            <p style={text}>Tu banco puede tardar unos minutos en confirmarlo. Esta página se actualiza sola.</p>
            <button onClick={() => { setProcessing(false); setError(null) }} style={linkBtn}>Elegir otro medio de pago</button>
          </>
        )}

        {view?.state === "pending" && !processing && (
          <>
            <h1 style={title}>{qrOpen ? "Paga con Bre-B" : `Pago de ${persons}`}</h1>

            {!qrOpen && (
              <>
                <p style={text}>
                  {view.name ? `Reserva de ${view.name}: ` : ""}
                  {view.experienceTitle}
                  {view.date ? `, ${formatLocalDate(view.date, { weekday: "long", day: "numeric", month: "long" })}` : ""}.
                </p>
                <div style={amountBox}>
                  <span style={amountValue}>${formatPrice(view.amount)}</span>
                  {view.dueAt && <span style={small}>Paga antes del {formatDeadline(view.dueAt)}</span>}
                </div>
                {view.rejected && (
                  <p style={notice}>
                    No encontramos la transferencia que nos avisaste. Revisa en tu banco si salió. Si ya pagaste, envíanos el comprobante por WhatsApp.
                  </p>
                )}
                <p style={question}>¿Cómo quieres pagar?</p>
                <button onClick={() => { setError(null); setQrOpen(true) }} className="vb-btn-primary" style={{ ...primaryBtn, position: "relative" }}>
                  <QrCode size={18} strokeWidth={2} />
                  Pagar por QR o Bre-B
                  <span style={badge}>Recomendado</span>
                </button>
                <button onClick={() => void payWithWompi()} disabled={!widgetReady || !!busy} style={{ ...secondaryBtn, opacity: !widgetReady || busy ? 0.6 : 1 }}>
                  {busy === "wompi" ? <Loader2 size={18} className="animate-spin" /> : <CreditCard size={18} strokeWidth={2} />}
                  Pagar con tarjeta, Nequi o PSE
                </button>
                <p style={small}>Pago seguro con Wompi</p>
              </>
            )}

            {qrOpen && (
              <>
                <p style={text}>Escanea el QR desde la app de tu banco, o copia la llave si estás en el mismo celular.</p>
                <a href={MANUAL_PAYMENT.qr} download="vivabox-bre-b-qr.jpg" aria-label="Descargar el código QR">
                  {/* eslint-disable-next-line @next/next/no-img-element -- QR : servi tel quel, sans recompression */}
                  <img src={MANUAL_PAYMENT.qr} alt="Código QR Bre-B de Vivabox Colombia" width={200} height={357} style={qr} />
                </a>
                <p style={small}>Toca el QR para descargarlo</p>
                <div style={details}>
                  <CopyRow label="Monto exacto (COP)" value={String(view.amount)} display={`$${formatPrice(view.amount)}`} />
                  <CopyRow label="Llave Bre-B" value={MANUAL_PAYMENT.llave} note={`Tu banco debe mostrar ${MANUAL_PAYMENT.holder}.`} />
                  {view.reference && <CopyRow label="Si hay campo de mensaje, escribe" value={view.reference} last />}
                </div>
                <button onClick={() => void reportTransfer()} disabled={!!busy} className="vb-btn-primary" style={{ ...primaryBtn, opacity: busy ? 0.6 : 1 }}>
                  {busy === "report" ? "Enviando..." : "Ya hice el pago"}
                </button>
                <button onClick={() => { setError(null); setQrOpen(false) }} style={linkBtn}>
                  <ArrowLeft size={14} strokeWidth={2} />
                  Elegir otro medio de pago
                </button>
              </>
            )}
          </>
        )}

        {error && <p role="alert" style={errorText}>{error}</p>}

        {(view || failure) && (
          <a href={help} target="_blank" rel="noopener noreferrer" style={{ ...linkBtn, fontSize: 13 }}>
            <MessageCircle size={14} strokeWidth={2} />
            ¿Necesitas ayuda? Escríbenos por WhatsApp
          </a>
        )}
      </div>
    </div>
  )
}

function CopyRow({ label, value, display, note, last }: { label: string; value: string; display?: string; note?: string; last?: boolean }) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // Presse-papiers refusé : la valeur reste visible.
    }
  }
  return (
    <div style={{ ...row, borderBottom: last ? "none" : row.borderBottom }}>
      <div style={{ minWidth: 0 }}>
        <span style={rowLabel}>{label}</span>
        <span style={rowValue}>{display ?? value}</span>
        {note && <span style={rowLabel}>{note}</span>}
      </div>
      <button type="button" onClick={() => void copy()} style={copyBtn} aria-label={`Copiar: ${label}`}>
        {copied ? <Check size={14} strokeWidth={2.25} /> : <Copy size={14} strokeWidth={2} />}
        {copied ? "Copiado" : "Copiar"}
      </button>
    </div>
  )
}

const NAVY = "#152F40"
const GREY = "#5b6b77"

const container: React.CSSProperties = {
  minHeight: "100dvh",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "28px 16px",
  boxSizing: "border-box",
  background: "#FAF8F5",
}
const card: React.CSSProperties = {
  width: "100%",
  maxWidth: 440,
  padding: "28px 20px",
  borderRadius: 24,
  background: "#fff",
  border: "1px solid #ECEAE5",
  color: NAVY,
  textAlign: "center",
  boxSizing: "border-box",
}
const logo: React.CSSProperties = { height: 48, width: "auto", display: "block", margin: "0 auto 18px" }
const title: React.CSSProperties = { fontSize: 23, fontWeight: 700, lineHeight: 1.25, margin: "0 0 8px" }
const text: React.CSSProperties = { fontSize: 14.5, color: GREY, lineHeight: 1.5, margin: "0 0 18px" }
const small: React.CSSProperties = { fontSize: 12.5, color: GREY, margin: "8px 0 0", display: "block" }
const question: React.CSSProperties = { fontSize: 14, fontWeight: 600, margin: "0 0 16px" }
const amountBox: React.CSSProperties = { background: "#FAF8F5", borderRadius: 16, padding: "16px 14px", margin: "0 0 20px" }
const amountValue: React.CSSProperties = { fontSize: 32, fontWeight: 700, fontVariantNumeric: "tabular-nums" }
const notice: React.CSSProperties = { fontSize: 13.5, lineHeight: 1.45, color: "#7A4B00", background: "#FFF4E0", borderRadius: 14, padding: "12px 14px", margin: "0 0 18px", textAlign: "left" }
const btn: React.CSSProperties = {
  width: "100%",
  minHeight: 52,
  borderRadius: 16,
  border: "none",
  fontSize: 15.5,
  fontWeight: 600,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  cursor: "pointer",
}
const primaryBtn: React.CSSProperties = { ...btn, background: NAVY, color: "#fff" }
const secondaryBtn: React.CSSProperties = { ...btn, background: "#fff", color: NAVY, border: "1px solid #D9D6CF", marginTop: 12 }
const badge: React.CSSProperties = {
  position: "absolute",
  top: -10,
  right: 14,
  background: "#fff",
  color: "#B4540A",
  fontSize: 10.5,
  fontWeight: 700,
  borderRadius: 999,
  padding: "3px 9px",
  boxShadow: "0 1px 5px rgba(0,0,0,0.18)",
}
const linkBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
  minHeight: 44,
  background: "none",
  border: "none",
  color: GREY,
  fontSize: 14,
  textDecoration: "underline",
  textUnderlineOffset: 2,
  marginTop: 8,
  cursor: "pointer",
}
const qr: React.CSSProperties = { display: "block", margin: "0 auto", borderRadius: 14, maxWidth: "100%", height: "auto" }
const details: React.CSSProperties = { textAlign: "left", background: "#FAF8F5", borderRadius: 16, padding: "4px 14px", margin: "16px 0 18px" }
const row: React.CSSProperties = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "12px 0", borderBottom: "1px solid #ECEAE5" }
const rowLabel: React.CSSProperties = { display: "block", fontSize: 12.5, color: GREY }
const rowValue: React.CSSProperties = { display: "block", fontSize: 17, fontWeight: 700, fontVariantNumeric: "tabular-nums" }
const copyBtn: React.CSSProperties = {
  flexShrink: 0,
  minHeight: 40,
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "0 12px",
  borderRadius: 12,
  border: "1px solid #D9D6CF",
  background: "#fff",
  color: NAVY,
  fontSize: 12.5,
  fontWeight: 600,
  cursor: "pointer",
}
const okIcon: React.CSSProperties = {
  width: 52,
  height: 52,
  borderRadius: "50%",
  background: "#E7F5EC",
  color: "#1E7A3B",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  margin: "0 auto 14px",
}
const errorText: React.CSSProperties = { color: "#B42318", fontSize: 13.5, lineHeight: 1.4, margin: "14px 0 0" }
