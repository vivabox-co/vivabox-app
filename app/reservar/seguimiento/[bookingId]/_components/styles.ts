/* ---------- STYLES : carte "Nueva fecha" (alternative_proposed) ---------- */

export const guardianEmailInput: React.CSSProperties = {
  width: "100%",
  padding: "11px 14px",
  margin: "4px 0 12px",
  borderRadius: 12,
  border: "1px solid #ddd",
  fontSize: 15,
  boxSizing: "border-box",
}

export const guardianLinkBtn: React.CSSProperties = {
  display: "block",
  margin: "12px auto 0",
  background: "none",
  border: "none",
  color: "#777",
  fontSize: 13,
  textDecoration: "underline",
  cursor: "pointer",
}

export const paymentCard: React.CSSProperties = {
  marginBottom: 18,
  padding: "18px 20px",
  borderRadius: 20,
  background: "#fff",
  border: "1px solid #ECEAE5",
}

export const paymentCardHeader: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 10,
  marginBottom: 6,
}

export const paymentCardLabel: React.CSSProperties = {
  fontSize: 13,
  fontWeight: 700,
  letterSpacing: 0.3,
  textTransform: "uppercase",
  color: "#8f8f8f",
}

export const paymentPaidBadge: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 700,
  padding: "3px 10px",
  borderRadius: 999,
  background: "#E7F5EC",
  color: "#1E7A3B",
}

export const paymentCardText: React.CSSProperties = {
  margin: "0 0 12px",
  fontSize: 14,
  color: "#444",
  lineHeight: 1.45,
}

export const paymentCardBtn: React.CSSProperties = {
  width: "100%",
  padding: 14,
  borderRadius: 14,
  background: "#152F40",
  color: "#fff",
  fontSize: 15,
  fontWeight: 600,
  border: "none",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
}

export const paymentCardError: React.CSSProperties = {
  marginTop: 10,
  fontSize: 13,
  color: "#B42318",
  textAlign: "center",
}

export const historyBox: React.CSSProperties = {
  marginBottom: 18,
  padding: "12px 16px",
  borderRadius: 16,
  background: "#F3F1EC",
}

export const historyTitle: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: 0.3,
  textTransform: "uppercase",
  color: "#888",
  marginBottom: 6,
}

export const historyRow: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 6,
  fontSize: 13,
  color: "#555",
  padding: "3px 0",
}

export const historyDate: React.CSSProperties = { textTransform: "capitalize" }

export const historyArrow: React.CSSProperties = { color: "#aaa" }

export const proposedCard: React.CSSProperties = {
  marginBottom: 18,
  padding: "20px 22px",
  borderRadius: 24,
  background: "#FFF6E9",
  border: "1px solid #F2DFB8",
  boxShadow: "0 8px 24px rgba(0,0,0,0.04)",
}

export const proposedLabel: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 700,
  letterSpacing: 0.4,
  textTransform: "uppercase",
  color: "#8A5300",
  marginBottom: 6,
}

export const proposedDate: React.CSSProperties = {
  fontSize: 21,
  fontWeight: 650,
  color: "#2E2212",
  lineHeight: 1.3,
}

export const proposedWhen: React.CSSProperties = {
  marginTop: 4,
  fontSize: 14,
  color: "#8A5300",
}

export const stepQuestion: React.CSSProperties = {
  margin: "0 0 10px",
  fontSize: 15,
  fontWeight: 600,
  color: "#152F40",
}

// Mêmes styles que les boutons de DynamicStatusBlock (primaire plein/foncé,
// secondaire bordé/transparent) pour rester cohérent avec le reste de
// l'écran même si la décision vit maintenant dans l'étape active.
export function stepPrimaryBtn(pending: boolean): React.CSSProperties {
  return {
    padding: "9px 16px",
    borderRadius: 999,
    border: "none",
    background: "#222",
    color: "white",
    fontSize: 13,
    fontWeight: 500,
    cursor: pending ? "default" : "pointer",
    opacity: pending ? 0.6 : 1,
  }
}

export function stepSecondaryBtn(pending: boolean): React.CSSProperties {
  return {
    padding: "9px 16px",
    borderRadius: 999,
    border: "1px solid #D8D2C7",
    background: "transparent",
    color: "#333",
    fontSize: 13,
    fontWeight: 500,
    cursor: pending ? "default" : "pointer",
    opacity: pending ? 0.6 : 1,
  }
}

// Lien discret pour l'option ultime ("Elegir otra experiencia") : pas un
// bouton plein, pour ne pas rivaliser visuellement avec "Buscar otra fecha"
// / "Hablar con Vivabox", qui restent le chemin normal.
export function stepLinkBtn(pending: boolean): React.CSSProperties {
  return {
    display: "block",
    padding: 0,
    border: "none",
    background: "none",
    color: "#888",
    fontSize: 13,
    fontWeight: 500,
    textDecoration: "underline",
    cursor: pending ? "default" : "pointer",
    opacity: pending ? 0.6 : 1,
  }
}

/* ---------- STYLES (écran d'erreur, aligné sur app/error.tsx) ---------- */

export const errorContainer: React.CSSProperties = {
  minHeight: "100dvh",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "32px 24px",
  background: "#FAF8F5",
  boxSizing: "border-box",
}

export const errorCard: React.CSSProperties = {
  maxWidth: 420,
  width: "100%",
  background: "#fff",
  padding: "36px 24px 28px",
  borderRadius: 26,
  boxShadow: "0 20px 60px rgba(0,0,0,0.08)",
  textAlign: "center",
}

export const errorLogo: React.CSSProperties = {
  width: 72,
  height: "auto",
  display: "block",
  margin: "0 auto 24px",
}

export const errorTitle: React.CSSProperties = {
  fontSize: 22,
  fontWeight: 650,
  lineHeight: 1.3,
  marginBottom: 12,
}

export const errorText: React.CSSProperties = {
  fontSize: 15,
  opacity: 0.65,
  lineHeight: 1.5,
  marginBottom: 28,
}

export const errorButton: React.CSSProperties = {
  display: "block",
  width: "100%",
  height: 52,
  lineHeight: "52px",
  borderRadius: 14,
  background: "#152F40",
  color: "#fff",
  fontSize: 15,
  fontWeight: 600,
  border: "none",
  cursor: "pointer",
  boxShadow: "0 10px 26px rgba(0,0,0,0.18)",
}

