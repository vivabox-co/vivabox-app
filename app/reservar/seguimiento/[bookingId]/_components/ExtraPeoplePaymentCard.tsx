"use client"

import { Lock, Loader2 } from "lucide-react"
import { formatPrice } from "@/lib/utils/formatPrice"
import { paymentCard, paymentCardHeader, paymentCardLabel, paymentPaidBadge, paymentCardText, paymentCardBtn, paymentCardError } from "./styles"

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

// Carte de paiement du supplément "personas extra" — affichée uniquement une
// fois la reserva confirmada (jamais avant, voir décision produit) et tant
// que le supplément n'est pas encore payé. Widget Wompi identique à celui du
// site vitrine (repo séparé, voir Web Site\vivabox\...\checkout\[slug]\pago\page.tsx).
export function ExtraPeoplePaymentCard({
  extraPeople,
  extraAmount,
  paid,
  onlinePayment,
  widgetReady,
  loading,
  error,
  onPay,
}: {
  extraPeople: number
  extraAmount: number
  paid: boolean
  onlinePayment: boolean
  widgetReady: boolean
  loading: boolean
  error: string | null
  onPay: () => void
}) {
  return (
    <div style={paymentCard}>
      <div style={paymentCardHeader}>
        <span style={paymentCardLabel}>
          {extraPeople} persona{extraPeople > 1 ? "s" : ""} extra
        </span>
        {paid && <span style={paymentPaidBadge}>Pagado</span>}
      </div>

      {paid ? (
        <p style={paymentCardText}>Ya pagaste el suplemento de ${formatPrice(extraAmount)}. Todo listo.</p>
      ) : !onlinePayment ? (
        <p style={paymentCardText}>
          Te contactaremos para el pago de ${formatPrice(extraAmount)} de las personas extra.
        </p>
      ) : (
        <>
          <p style={paymentCardText}>
            Falta pagar ${formatPrice(extraAmount)} para confirmar el cupo de las personas extra.
          </p>
          <button
            onClick={onPay}
            disabled={loading || !widgetReady}
            className="vb-btn-primary"
            style={{ ...paymentCardBtn, opacity: loading || !widgetReady ? 0.6 : 1 }}
          >
            {loading ? (
              <>
                Procesando...
                <Loader2 size={16} strokeWidth={2} className="animate-spin" />
              </>
            ) : (
              <>
                Pagar ${formatPrice(extraAmount)}
                <Lock size={16} strokeWidth={2} />
              </>
            )}
          </button>
          {error && <p style={paymentCardError}>{error}</p>}
        </>
      )}
    </div>
  )
}
