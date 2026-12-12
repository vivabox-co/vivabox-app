import { Clock, Info, MapPin, Utensils } from "lucide-react"
import { arrivalSections, type Place } from "@/lib/utils/arrivalInfo"
import type { Experience } from "@/lib/data/types"

const ICONS: Record<string, typeof MapPin> = {
  "Al llegar": Clock,
  "Qué incluye": Utensils,
  "Para tener en cuenta": Info,
}

export function ArrivalInfo({ place, firstName, experience }: { place: Place | null; firstName: string; experience: Experience | null }) {
  const sections = arrivalSections({
    place,
    firstName,
    category: experience?.category,
    includes: experience?.includes,
    requirements: experience?.requirements,
    importantToKnow: experience?.importantToKnow,
  })
  if (!place && !sections.length) return null

  return (
    <div style={card}>
      {place && (
        <section style={block}>
          <div style={heading}><MapPin size={17} color={ACCENT} />Cómo llegar</div>
          <div style={{ fontWeight: 600 }}>{place.name}</div>
          <div style={{ marginBottom: 10 }}>{place.address}</div>
          <div style={{ display: "flex", gap: 8 }}>
            <a href={place.mapsUrl} target="_blank" rel="noopener noreferrer" style={button}>Google Maps</a>
            <a href={place.wazeUrl} target="_blank" rel="noopener noreferrer" style={button}>Waze</a>
          </div>
        </section>
      )}
      {sections.map((section) => {
        const Icon = ICONS[section.title] ?? Info
        return (
          <section key={section.title} style={block}>
            <div style={heading}><Icon size={17} color={ACCENT} />{section.title}</div>
            <ul style={{ margin: 0, paddingLeft: 18, listStyle: "disc" }}>
              {section.lines.map((line) => <li key={line} style={{ marginBottom: 3 }}>{line}</li>)}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

const ACCENT = "#E67705"
const card: React.CSSProperties = { marginTop: 24, background: "#fff", borderRadius: 18, padding: "4px 18px", fontSize: 14, lineHeight: 1.5, color: "#222" }
const block: React.CSSProperties = { padding: "14px 0", borderBottom: "1px solid #F3EFEA" }
const heading: React.CSSProperties = { display: "flex", alignItems: "center", gap: 8, fontWeight: 600, fontSize: 15, marginBottom: 8 }
const button: React.CSSProperties = { flex: 1, textAlign: "center", padding: "10px", borderRadius: 11, background: "#F3EFEA", color: "#222", fontWeight: 600, fontSize: 13, textDecoration: "none" }
