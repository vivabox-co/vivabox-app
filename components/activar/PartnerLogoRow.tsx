import Image from "next/image"
import type { Partner } from "@/lib/constants/partners"

// Rangée « logo partenaire × Vivabox », identique sur /activar/<slug> et sur
// /activar/datos : la même mise en place des deux côtés évite tout saut au
// passage d'une page à l'autre.
export default function PartnerLogoRow({ partner }: { partner: Partner }) {
  return (
    <div style={row}>
      <Image
        src={partner.logo}
        alt={partner.name}
        width={partner.logoWidth}
        height={partner.logoHeight}
        style={{
          ...logo,
          height: partner.row?.logoHeight ?? logo.height,
          mixBlendMode: partner.whiteBackground ? "multiply" : undefined,
        }}
      />
      <span style={cross} aria-hidden="true">×</span>
      {/* eslint-disable-next-line @next/next/no-img-element -- SVG/icône : next/image n'optimise pas les SVG */}
      <img
        src="/logo/LogoVivaboxSVG.svg"
        alt="Vivabox"
        style={{
          ...logo,
          height: partner.row?.vivaboxHeight ?? logo.height,
          marginLeft: partner.row?.vivaboxShift,
        }}
      />
    </div>
  )
}

const row: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 18,
}

const logo: React.CSSProperties = {
  height: 64,
  width: "auto",
  display: "block",
}

const cross: React.CSSProperties = {
  fontSize: 28,
  fontWeight: 300,
  lineHeight: 1,
  color: "#152F40",
}
