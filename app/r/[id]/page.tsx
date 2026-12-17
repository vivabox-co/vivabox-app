import type { Metadata } from "next"
import Link from "next/link"
import QRCode from "qrcode"
import { getRegalo, recordRegaloView } from "@/lib/services/regalo"
import { APP_URL } from "@/lib/constants/site"
import RegaloCard from "./RegaloCard"
import { splitName } from "@/lib/utils/regaloPrefill"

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

  const code = (regalo.codeNormalized.match(/.{1,4}/g) || []).join("-")
  const qrSvg = await QRCode.toString(`${APP_URL}/r/${regalo.id}`, {
    type: "svg",
    margin: 0,
    errorCorrectionLevel: "M",
    color: { dark: "#152F40", light: "#ffffff" },
  })

  const intro = (
    <>
      <Logos />
      <p style={eyebrow}>E-TICKET REGALO</p>
      <h1 style={title}>{regalo.recipientName.trim() ? `${splitName(regalo.recipientName).nombre}, esto es para ti` : "Esto es para ti"}</h1>
      <p style={regalo.message ? { ...subtitle, margin: "0 0 20px" } : subtitle}>
        {splitName(regalo.senderName).nombre} te regala{" "}
        {regalo.quantity > 1
          ? `${regalo.quantity} experiencias para vivir. Tú eliges cuáles.`
          : "una experiencia para vivir. Tú eliges cuál."}
      </p>
      {regalo.message && (
        <blockquote style={messageBox}>
          <p style={messageText}>{regalo.message}</p>
          {regalo.signature && <footer style={messageSignature}>{regalo.signature}</footer>}
        </blockquote>
      )}
    </>
  )

  const outro = (
    <>
      <div className="regalo-qr">
        <div style={qrPlate} dangerouslySetInnerHTML={{ __html: qrSvg }} />
        <p style={qrHint}>Vivabox se activa desde el celular. Escanea este código con tu teléfono.</p>
      </div>

      <p style={codeLine}>
        Tu código: <strong style={codeValue}>{code}</strong>
      </p>

      <style>{`
        .regalo-qr { display: none; }
        @media (min-width: 900px) {
          .regalo-cta { display: none !important; }
          .regalo-qr { display: block; }
        }
      `}</style>
    </>
  )

  return (
    <RegaloCard
      code={regalo.codeNormalized}
      recipientName={regalo.recipientName}
      styles={{ container, bgImage, bgOverlay, card, button }}
      intro={intro}
      outro={outro}
    />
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
const logos: React.CSSProperties = { display: "flex", flexDirection: "column", alignItems: "center", gap: 4, marginBottom: 18 }
const gift: React.CSSProperties = { height: 60, width: "auto", display: "block" }
const wordmark: React.CSSProperties = { height: 45, width: "auto", display: "block" }
const eyebrow: React.CSSProperties = { textAlign: "center", fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", color: "#FE842F", margin: 0 }
const title: React.CSSProperties = { textAlign: "center", fontSize: 28, fontWeight: 700, lineHeight: 1.2, margin: "10px 0 8px" }
const subtitle: React.CSSProperties = { textAlign: "center", fontSize: 14, color: GREY, margin: "0 0 32px" }
const messageBox: React.CSSProperties = { margin: "0 0 28px", padding: "16px 18px", borderRadius: 18, background: "#FFF6EE", textAlign: "center" }
const messageText: React.CSSProperties = { margin: 0, fontSize: 15, lineHeight: 1.55, color: NAVY, whiteSpace: "pre-line", overflowWrap: "anywhere" }
const messageSignature: React.CSSProperties = { marginTop: 8, fontSize: 13, fontWeight: 600, color: NAVY }
const codeLine: React.CSSProperties = { textAlign: "center", fontSize: 13, color: GREY, margin: "18px 0 0" }
const codeValue: React.CSSProperties = { color: NAVY, fontWeight: 600, letterSpacing: "0.02em", whiteSpace: "nowrap", userSelect: "all" }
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
