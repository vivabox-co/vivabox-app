import type { Metadata } from "next"
import Link from "next/link"
import QRCode from "qrcode"
import { getRegalo, recordRegaloView } from "@/lib/services/regalo"
import { APP_URL } from "@/lib/constants/site"

type Props = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const regalo = await getRegalo(id)
  const title = regalo ? "Tienes una Vivabox 🎁" : "Vivabox"
  return {
    title,
    description: regalo ? `${regalo.senderName} te regala una experiencia Vivabox.` : undefined,
    robots: { index: false, follow: false },
    openGraph: { title },
  }
}

export default async function RegaloPage({ params }: Props) {
  const { id } = await params
  const regalo = await getRegalo(id)

  if (!regalo || regalo.status === "unavailable") {
    return (
      <Shell>
        <Logos />
        <h1 style={title}>Este enlace ya no está disponible</h1>
        <p style={subtitle}>Si crees que es un error, escríbenos y lo revisamos.</p>
      </Shell>
    )
  }

  if (regalo.status === "activated") {
    return (
      <Shell>
        <Logos />
        <h1 style={title}>Esta Vivabox ya fue activada</h1>
        <p style={subtitle}>Si eres tú, entra para elegir tu experiencia.</p>
        <Link href="/activar" style={button}>Ir a mi Vivabox</Link>
      </Shell>
    )
  }

  await recordRegaloView(regalo.id)

  const activarUrl = `/activar?code=${encodeURIComponent(regalo.codeNormalized)}`
  const code = (regalo.codeNormalized.match(/.{1,4}/g) || []).join("-")
  const qrSvg = await QRCode.toString(`${APP_URL}/r/${regalo.id}`, {
    type: "svg",
    margin: 0,
    errorCorrectionLevel: "M",
    color: { dark: "#152F40", light: "#ffffff" },
  })

  return (
    <Shell>
      <Logos />
      <p style={eyebrow}>E-TICKET REGALO</p>
      <h1 style={title}>Tienes una Vivabox</h1>
      <p style={subtitle}>Una experiencia para vivir, pensada para ti.</p>

      <div style={details}>
        <div>
          <p style={label}>PARA</p>
          <p style={nameBig}>{regalo.recipientName}</p>
        </div>
        <div>
          <p style={label}>DE PARTE DE</p>
          <p style={nameSmall}>{regalo.senderName}</p>
        </div>
      </div>
      <div>
        <p style={label}>CONTIENE</p>
        <p style={nameSmall}>{regalo.quantity} Vivabox</p>
      </div>

      <p style={{ ...label, textAlign: "center", marginTop: 36 }}>TU CÓDIGO DE ACTIVACIÓN</p>
      <div style={codeBox}>{code}</div>

      <a href={activarUrl} className="regalo-cta" style={button}>Activar mi Vivabox</a>

      <div className="regalo-qr">
        <div style={qrPlate} dangerouslySetInnerHTML={{ __html: qrSvg }} />
        <p style={qrHint}>Vivabox se activa desde el celular. Escanea este código con tu teléfono.</p>
      </div>

      <style>{`
        .regalo-qr { display: none; }
        @media (min-width: 900px) {
          .regalo-cta { display: none !important; }
          .regalo-qr { display: block; }
        }
      `}</style>
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div style={container}>
      <div style={bgImage} />
      <div style={bgOverlay} />
      <div style={card}>{children}</div>
    </div>
  )
}

function Logos() {
  return (
    <div style={logos}>
      {/* eslint-disable-next-line @next/next/no-img-element -- SVG/icône : next/image n'optimise pas les SVG */}
      <img src="/logo/LogoVivaboxSVG.svg" alt="" style={gift} />
      {/* eslint-disable-next-line @next/next/no-img-element -- SVG/icône : next/image n'optimise pas les SVG */}
      <img src="/logo/VivaboxTextBR.svg" alt="Vivabox" style={wordmark} />
    </div>
  )
}

const NAVY = "#152F40"
const GREY = "#6b7a86"

const container: React.CSSProperties = {
  position: "relative",
  minHeight: "100dvh",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "32px 20px",
  boxSizing: "border-box",
}
const bgImage: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  backgroundImage: "url('/image/image_welcome.webp')",
  backgroundSize: "cover",
  backgroundPosition: "center",
  zIndex: 0,
}
const bgOverlay: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  background: "rgba(255,255,255,0.25)",
  zIndex: 0,
}
const card: React.CSSProperties = {
  position: "relative",
  zIndex: 1,
  width: "100%",
  maxWidth: 440,
  padding: "40px 28px 36px",
  borderRadius: 26,
  background: "rgba(255,255,255,0.82)",
  boxShadow: "0 30px 80px rgba(0,0,0,0.12)",
  backdropFilter: "blur(14px)",
  WebkitBackdropFilter: "blur(14px)",
  color: NAVY,
}
const logos: React.CSSProperties = { display: "flex", flexDirection: "column", alignItems: "center", gap: 10, marginBottom: 30 }
const gift: React.CSSProperties = { height: 60, width: "auto", display: "block" }
const wordmark: React.CSSProperties = { height: 40, width: "auto", display: "block" }
const eyebrow: React.CSSProperties = { textAlign: "center", fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", color: "#FE842F", margin: 0 }
const title: React.CSSProperties = { textAlign: "center", fontSize: 28, fontWeight: 700, lineHeight: 1.2, margin: "10px 0 8px" }
const subtitle: React.CSSProperties = { textAlign: "center", fontSize: 14, color: GREY, margin: "0 0 32px" }
const details: React.CSSProperties = { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 20 }
const label: React.CSSProperties = { fontSize: 10.5, fontWeight: 700, letterSpacing: "0.06em", color: GREY, margin: "0 0 4px" }
const nameBig: React.CSSProperties = { fontSize: 18, fontWeight: 700, margin: 0 }
const nameSmall: React.CSSProperties = { fontSize: 15, fontWeight: 700, margin: 0 }
const codeBox: React.CSSProperties = {
  textAlign: "center",
  fontSize: "clamp(22px, 7vw, 28px)",
  fontWeight: 700,
  letterSpacing: "0.02em",
  padding: "16px 12px",
  borderRadius: 18,
  background: "rgba(255,255,255,0.92)",
  marginBottom: 28,
}
const button: React.CSSProperties = {
  display: "block",
  textAlign: "center",
  textDecoration: "none",
  padding: "15px 20px",
  borderRadius: 16,
  background: NAVY,
  color: "#fff",
  fontSize: 16,
  fontWeight: 600,
  boxShadow: "0 10px 30px rgba(0,0,0,0.2)",
}
const qrPlate: React.CSSProperties = { width: 148, height: 148, margin: "0 auto", padding: 12, background: "#fff", borderRadius: 14, boxSizing: "border-box" }
const qrHint: React.CSSProperties = { textAlign: "center", fontSize: 13, color: GREY, margin: "14px 0 0" }
