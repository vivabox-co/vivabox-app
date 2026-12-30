"use client"

import { useEffect, useState } from "react"
import { Calendar, X } from "lucide-react"
import DatePickerModal from "./DatePickerModal"
import HourSelect from "./HourSelect"
import { fetchExperiences } from "@/lib/data/fetchExperiences"
import { getClosedWeekdays, getSchedule, getTimeSlots, type Bookable } from "@/lib/constants/openingHours"
import { resolveSlotDisplay } from "@/lib/utils/bookingSlot"
import { formatLocalDate } from "@/lib/utils/formatLocalDate"
import { reportError } from "@/lib/utils/reportError"

type Props = {
  bookingId: string
  experienceId: string
  category: string
  onClose: () => void
  onSuccess: (data: { date: string; time: string }) => void
}

export default function RescheduleModal({ bookingId, experienceId, category, onClose, onSuccess }: Props) {
  const [date, setDate] = useState<string | null>(null)
  const [hour, setHour] = useState("")
  const [openHours, setOpenHours] = useState(false)
  // null tant que le catalogue charge : ni calendrier ni heures avant, pour ne
  // pas proposer des jours ou des heures faux.
  const [experience, setExperience] = useState<Bookable | null>(null)
  const [openCalendar, setOpenCalendar] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    // Introuvable (retirée du catalogue) : les horaires connus par code
    // s'appliquent quand même, sinon la plage par type.
    const fallback: Bookable = { id: experienceId, category, activity_key: "" }

    fetchExperiences()
      .catch(() => [])
      .then((list) => {
        if (!cancelled) setExperience(list.find((e) => e.id === experienceId) ?? fallback)
      })

    return () => {
      cancelled = true
    }
  }, [experienceId, category])

  const slots = experience && date ? getTimeSlots(experience, date) : []
  const isStay = !!experience && getSchedule(experience).kind === "arrival"
  const canSubmit = !!date && !submitting

  async function handleSubmit() {
    if (!date) return
    setSubmitting(true)
    setError(null)

    try {
      const res = await fetch(`/api/booking/${bookingId}/reschedule`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, hour }),
      })
      const data = await res.json()

      if (data.success) {
        const newDate = data.data?.requested_date ?? date
        onSuccess({ date: newDate, time: resolveSlotDisplay(data.data?.message ?? null, newDate) })
        onClose()
      } else {
        reportError("Changement de dates", data.error, { bookingId })
        setError("No pudimos actualizar tus fechas. Intenta de nuevo.")
      }
    } catch (err) {
      console.error("Error rescheduling booking:", err)
      reportError("Changement de dates", "NETWORK_ERROR", { bookingId, detail: err })
      setError("Error de conexión. Intenta de nuevo.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <div style={overlay} onClick={onClose}>
        <div style={modal} onClick={(e) => e.stopPropagation()}>
          <div style={header}>
            <h3 style={{ margin: 0, fontSize: 18 }}>Cambiar fecha</h3>
            <button onClick={onClose} style={closeBtn}>
              <X size={18} />
            </button>
          </div>

          <p style={hint}>
            Elige una nueva fecha y, si quieres, {isStay ? "tu hora de llegada" : "una hora"}. Volveremos a coordinar con el lugar.
          </p>

          <button onClick={() => setOpenCalendar(true)} disabled={!experience} style={{ ...dateBtn, opacity: experience ? 1 : 0.5 }}>
            <Calendar size={16} />
            {date ? formatLocalDate(date, { day: "numeric", month: "long" }) : "Elegir fecha"}
          </button>

          {date && (
            <div style={hourRow}>
              <span style={hourLabel}>{isStay ? "Hora de llegada" : "Hora preferida"}</span>
              <HourSelect
                value={hour}
                options={slots}
                color="#152F40"
                open={openHours}
                onOpenChange={setOpenHours}
                onChange={setHour}
                openUp
              />
            </div>
          )}

          {error && <p style={errorText}>{error}</p>}

          <button className="vb-btn-primary" onClick={handleSubmit} disabled={!canSubmit} style={{ ...submitBtn, opacity: canSubmit ? 1 : 0.4 }}>
            {submitting ? "Guardando..." : "Guardar cambios"}
          </button>
        </div>
      </div>

      {openCalendar && (
        <DatePickerModal
          initialDates={date ? [date] : []}
          closedWeekdays={experience ? getClosedWeekdays(experience) : []}
          onClose={() => setOpenCalendar(false)}
          onSelect={(payload) => {
            const next = payload.dates[0] ?? null
            setDate(next)
            // L'heure choisie peut ne pas exister ce jour-là.
            if (!next || !experience || !getTimeSlots(experience, next).includes(hour)) setHour("")
          }}
        />
      )}
    </>
  )
}

/* ---------- STYLES ---------- */

const overlay: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  background: "rgba(0,0,0,0.25)",
  display: "flex",
  alignItems: "flex-end",
  justifyContent: "center",
  zIndex: 2000,
}

const modal: React.CSSProperties = {
  width: "100%",
  maxWidth: 500,
  background: "#fff",
  borderRadius: "28px 28px 0 0",
  padding: "24px 20px 32px",
}

const header: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
}

const closeBtn: React.CSSProperties = {
  width: 32,
  height: 32,
  borderRadius: "50%",
  border: "none",
  background: "#F3F3F3",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
}

const hint: React.CSSProperties = { fontSize: 13, color: "#777", marginTop: 10, marginBottom: 18, lineHeight: 1.4 }

const dateBtn: React.CSSProperties = {
  width: "100%",
  padding: "14px 16px",
  borderRadius: 14,
  border: "1px solid #E5E2DB",
  background: "#F7F5F2",
  display: "flex",
  alignItems: "center",
  gap: 8,
  fontSize: 14,
  fontWeight: 500,
  cursor: "pointer",
  textTransform: "capitalize",
}

const hourRow: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 8,
  marginTop: 14,
}

const hourLabel: React.CSSProperties = { fontSize: 13, fontWeight: 600, color: "#444" }

const errorText: React.CSSProperties = { color: "#B42318", fontSize: 13, marginTop: 14 }

const submitBtn: React.CSSProperties = {
  marginTop: 24,
  width: "100%",
  padding: 16,
  borderRadius: 14,
  background: "#152F40",
  color: "#fff",
  fontWeight: 600,
  border: "none",
  cursor: "pointer",
}
