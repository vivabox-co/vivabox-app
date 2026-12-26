"use client"

import { Lock } from "lucide-react"
import { formatPrice } from "@/lib/utils/formatPrice"
import { paymentCard, paymentCardHeader, paymentCardLabel, paymentPaidBadge, paymentCardText, paymentCardBtn } from "./styles"

// Supplément "personas extra", affiché seulement une fois la réservation
// confirmée. Le paiement lui-même se fait sur /pago-extra/<jeton> (Bre-B ou
// Wompi), la page que reçoivent aussi l'e-mail et le message WhatsApp.
export function ExtraPeoplePaymentCard({
  extraPeople,
  extraAmount,
  paid,
  payUrl,
}: {
  extraPeople: number
  extraAmount: number
  paid: boolean
  payUrl: string | null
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
        <p style={{ ...paymentCardText, margin: 0 }}>Ya pagaste el suplemento de ${formatPrice(extraAmount)}. Todo listo.</p>
      ) : (
        <>
          <p style={paymentCardText}>
            {payUrl
              ? "Completa el pago de las personas extra por Bre-B, tarjeta, Nequi o PSE. Si ya pagaste, aquí ves el estado."
              : `Te contactaremos para el pago de $${formatPrice(extraAmount)} de las personas extra.`}
          </p>
          {payUrl && (
            <a href={payUrl} className="vb-btn-primary" style={{ ...paymentCardBtn, textDecoration: "none", boxSizing: "border-box" }}>
              Ir al pago
              <Lock size={16} strokeWidth={2} />
            </a>
          )}
        </>
      )}
    </div>
  )
}
