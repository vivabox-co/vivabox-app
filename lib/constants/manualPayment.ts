// Datos de cobro Bre-B — copia de src/services/manualPayment.ts del site
// vitrine (repo separado): mantener iguales. La llave es pública por diseño;
// `holder` es el nombre exacto que muestra el banco antes de confirmar.
export const MANUAL_PAYMENT = {
  llave: "0092738144",
  holder: "Vivabox Colombia Sas",
  qr: "/image/pago/vivabox-bre-b-qr.jpg",
} as const
