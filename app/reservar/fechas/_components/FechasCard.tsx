"use client"

import { Calendar } from "lucide-react"
import DatePickerModal from "@/components/ui/DatePickerModal"
import { MAX_DATES, formatDateChip } from "./shared"
import { sectionPrimary, sectionHeaderRow, sectionTitle, sectionTitleIcon, sectionHeaderRight, counterBadge, sectionDescription, inlineTextLink, dateChipsRow, dateChipStyle } from "./styles"

/* ---------- FECHAS CARD (+ modal) ---------- */

export function FechasCard({
  categoryColor,
  selectedDates,
  setSelectedDates,
  datesMaxed,
  openCalendar,
  setOpenCalendar,
  closedWeekdays,
}: {
  categoryColor: string
  selectedDates: string[]
  setSelectedDates: (dates: string[]) => void
  datesMaxed: boolean
  openCalendar: boolean
  setOpenCalendar: (open: boolean) => void
  closedWeekdays?: number[]
}) {
  return (
    <>
      <section
        style={{ ...sectionPrimary, marginTop: 20, cursor: "pointer", WebkitTapHighlightColor: "transparent" }}
        onClick={() => setOpenCalendar(true)}
      >
        <div style={sectionHeaderRow}>
          <h2 style={sectionTitle}>
            <Calendar size={17} style={sectionTitleIcon} />
            Fechas posibles
          </h2>
          <div style={sectionHeaderRight}>
            <span style={{ ...counterBadge, color: selectedDates.length > 0 ? categoryColor : "#999" }}>
              {selectedDates.length}/{MAX_DATES}
            </span>
            {datesMaxed && (
              <button onClick={(e) => { e.stopPropagation(); setOpenCalendar(true) }} style={inlineTextLink}>
                Editar fechas →
              </button>
            )}
          </div>
        </div>

        <p style={sectionDescription}>
          Dinos hasta {MAX_DATES} fechas que te funcionen.
        </p>

        {selectedDates.length > 0 && (
          <div style={dateChipsRow}>
            {selectedDates.map((d, i) => (
              <span key={d} style={dateChipStyle(i === 0, categoryColor)}>
                {formatDateChip(d)}
              </span>
            ))}
          </div>
        )}

        {!datesMaxed && (
          <button onClick={(e) => { e.stopPropagation(); setOpenCalendar(true) }} style={inlineTextLink}>
            {selectedDates.length === 0 ? "+ Elegir fechas" : "+ Elegir otra fecha"}
          </button>
        )}
      </section>

      {openCalendar && (
        <DatePickerModal
          initialDates={selectedDates}
          categoryColor={categoryColor}
          closedWeekdays={closedWeekdays}
          onClose={() => setOpenCalendar(false)}
          onSelect={(payload) => {
            setSelectedDates(payload.dates)
            setOpenCalendar(false)
          }}
        />
      )}
    </>
  )
}
