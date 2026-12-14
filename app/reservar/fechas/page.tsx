"use client"

import { useEffect, useState } from "react"
import { useUI, usePageReady } from "@/components/ui/UIContext"
import { useRouter } from "next/navigation"
import { Clock, Users, Check, ArrowRight, ChevronDown } from "lucide-react"
import PhotoGallery from "@/components/ui/PhotoGallery"
import BrandRibbon from "@/components/ui/BrandRibbon"
import BrandDots from "@/components/ui/BrandDots"
import { formatPrice } from "@/lib/utils/formatPrice"
import { categoryColors } from "@/lib/map/categoryColors"
import { clampExtraPeople, getBaseCapacity, getExtraPersonPrice, getMaxExtraPeople } from "@/lib/constants/pricing"
import { MAX_DATES, formatDateChip } from "./_components/shared"
import { getClosedWeekdays, getSchedule, getTimeSlots } from "@/lib/constants/openingHours"
import { OneDateWarningModal } from "./_components/OneDateWarningModal"
import { FechasCard } from "./_components/FechasCard"
import { pageWrap, emptyStateWrap, emptyStateText, emptyStateBtn, heroWrapper, heroGradient, heroTitle, pageTitle, intro, introStrong, section, sectionTitle, sectionTitleIcon, sectionDescription, hourDateRow, hourDateLabel, hourFieldWrap, hourFieldWrapOpen, hourTrigger, hourMenuOverlay, hourMenuAnchor, hourMenu, hourMenuItem, hourMenuItemActive, hourMenuFade, personasMainRow, personasCount, personasIncluded, extraRow, extraBtn, extraCount, personasNote, extraPriceNote, cta } from "./_components/styles"

export default function FechasPage() {
  const {
    selectedExperience,
    setHideNav,
    reservationDates: selectedDates,
    setReservationDates: setSelectedDates,
    reservationExtraPeople: savedExtraPeople,
    setReservationExtraPeople: setExtraPeople,
    reservationHours: hours,
    setReservationHours: setHours,
    beginRouteTransition,
  } = useUI()
  const router = useRouter()

  // Fecha dont le menu d'heure est ouvert (null = tous fermés) — un seul menu
  // à la fois, comme l'ancien openHourSheet retiré en 19908cb.
  const [openHourMenu, setOpenHourMenu] = useState<string | null>(null)

  // Calendrier remonté ici (plutôt que local à FechasCard) pour que la popup
  // "1 seule fecha" ci-dessous puisse le rouvrir directement depuis son
  // bouton "Elegir más fechas".
  const [openCalendar, setOpenCalendar] = useState(false)

  // Avertissement affiché au clic sur "Continuar" quand une seule fecha est
  // choisie — le max est 3 mais rien n'empêchait avant de foncer avec une
  // seule, ce qui réduit les chances que le prestador puisse confirmer.
  const [showOneDateWarning, setShowOneDateWarning] = useState(false)

  useEffect(() => {
    setHideNav(true)
    return () => setHideNav(false)
  }, [])

  // selectedExperience vient déjà de UIContext (aucun fetch au montage) :
  // la page est prête dès qu'elle est montée. Referme le loader plein écran
  // déclenché par beginRouteTransition() au clic sur "Elegir esta
  // experiencia" (voir app/mapa/page.tsx et RouteLoaderOverlay).
  usePageReady(true)

  // selectedExperience ne vit qu'en mémoire (jamais persisté) : un refresh, un
  // lien partagé ou un retour navigateur sur cette route l'efface. Avant, ça
  // laissait un écran blanc sans nav et sans issue (return null).
  useEffect(() => {
    if (!selectedExperience) {
      router.replace("/mapa")
    }
  }, [selectedExperience, router])

  if (!selectedExperience) {
    return (
      <div style={emptyStateWrap}>
        <p style={emptyStateText}>No hay ninguna experiencia seleccionada.</p>
        <button onClick={() => router.replace("/mapa")} style={emptyStateBtn}>
          Volver al mapa
        </button>
      </div>
    )
  }
  const exp = selectedExperience
  const categoryColor = categoryColors[exp.category] || "#111"
  const isStay = getSchedule(exp).kind === "arrival"

  const isFormComplete = selectedDates.length > 0
  const datesMaxed = selectedDates.length >= MAX_DATES

  // La cantidad de base viene del producto (format), pas d'un choix libre —
  // seul le nombre de personnes EN PLUS (si l'expérience le permet) est
  // ajustable, dans la limite de la fiche.
  const baseCapacity = getBaseCapacity(exp)
  const extraAllowed = !!exp.extraPeopleOption?.allowed
  const extraPeople = clampExtraPeople(exp, savedExtraPeople)
  const extraPrice = getExtraPersonPrice(exp)
  const extraMaxed = extraPeople >= getMaxExtraPeople(exp)
  const totalPeople = baseCapacity + extraPeople

  const photos = [exp.image, ...(exp.gallery || [])].filter(
    (src, i, arr) => !!src && arr.indexOf(src) === i
  )

  function handleContinue() {
    if (!isFormComplete) return
    if (selectedDates.length === 1) {
      setShowOneDateWarning(true)
      return
    }
    beginRouteTransition(undefined, true)
    router.push("/reservar/fechas/confirmar")
  }

  function handleContinueAnyway() {
    setShowOneDateWarning(false)
    beginRouteTransition(undefined, true)
    router.push("/reservar/fechas/confirmar")
  }

  return (
    <>
      <div style={pageWrap}>

        {/* 🔥 HERO IMMERSION — galería scrollable, comme dans DetailScreen */}
        <div style={heroWrapper}>
          <PhotoGallery
            photos={photos.length > 0 ? photos : ["/images/placeholder.jpg"]}
            alt={exp.title}
            dotsBottom={66}
          >
            <div style={heroGradient} />
            <div style={heroTitle}>{exp.title}</div>
          </PhotoGallery>
        </div>

        <BrandRibbon />

        <h1 style={pageTitle}>¿Cuándo te gustaría ir?</h1>

        <p style={{ ...intro, paddingBottom: 2 }}>
          Elige hasta 3 fechas. <strong style={introStrong}>Nosotros coordinamos.</strong>
        </p>

        <BrandDots style={{ justifyContent: "center", margin: "18px 0 0" }} />

        {/* ---------- FECHAS ---------- */}
        <FechasCard
          categoryColor={categoryColor}
          selectedDates={selectedDates}
          setSelectedDates={setSelectedDates}
          datesMaxed={datesMaxed}
          openCalendar={openCalendar}
          setOpenCalendar={setOpenCalendar}
          closedWeekdays={getClosedWeekdays(exp)}
        />

        {/* ---------- HORA PREFERIDA (por fecha, opcional) ---------- */}
        {selectedDates.length > 0 && (
          <section style={section}>
            <h2 style={sectionTitle}>
              <Clock size={17} style={sectionTitleIcon} />
              {isStay ? "Hora de llegada" : "Hora preferida"}
            </h2>
            <p style={sectionDescription}>
              Opcional: dinos a qué hora te viene mejor cada fecha. Confirmamos disponibilidad con el lugar.
            </p>

            {openHourMenu && (
              <div style={hourMenuOverlay} onClick={() => setOpenHourMenu(null)} />
            )}

            {selectedDates.map((d) => (
              <div key={d} style={hourDateRow}>
                <span style={hourDateLabel}>{formatDateChip(d)}</span>
                <div style={{ ...hourFieldWrap, ...(openHourMenu === d ? hourFieldWrapOpen : {}) }}>
                  <button
                    type="button"
                    onClick={() => setOpenHourMenu(openHourMenu === d ? null : d)}
                    style={{ ...hourTrigger, border: `1.5px solid ${categoryColor}`, background: `${categoryColor}14` }}
                  >
                    <Clock size={16} color={categoryColor} />
                    {hours[d] || "Elegir hora"}
                    <ChevronDown size={14} />
                  </button>

                  {openHourMenu === d && (
                    <div style={hourMenuAnchor}>
                      <div className="vb-hide-scrollbar" style={hourMenu}>
                        <div
                          style={{ ...hourMenuItem, ...(!hours[d] ? hourMenuItemActive : {}) }}
                          onClick={() => { setHours({ ...hours, [d]: "" }); setOpenHourMenu(null) }}
                        >
                          Sin preferencia
                        </div>
                        {getTimeSlots(exp, d).map((h) => (
                          <div
                            key={h}
                            style={{ ...hourMenuItem, ...(hours[d] === h ? hourMenuItemActive : {}) }}
                            onClick={() => { setHours({ ...hours, [d]: h }); setOpenHourMenu(null) }}
                          >
                            {h}
                          </div>
                        ))}
                      </div>
                      <div style={hourMenuFade} />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </section>
        )}

        {/* ---------- PERSONAS ---------- */}
        <section style={section}>
          <h2 style={sectionTitle}>
            <Users size={17} style={sectionTitleIcon} />
            Personas
          </h2>

          <div style={personasMainRow}>
            <span style={personasCount}>
              {totalPeople} {totalPeople === 1 ? "persona" : "personas"}
            </span>
            <span style={personasIncluded}>
              <Check size={13} color="#1E7A3B" />
              Incluido en tu regalo
            </span>
          </div>

          {extraAllowed && (
            <>
              <div style={extraRow}>
                <button
                  onClick={() => setExtraPeople(Math.max(0, extraPeople - 1))}
                  disabled={extraPeople === 0}
                  style={{ ...extraBtn, opacity: extraPeople === 0 ? 0.3 : 1 }}
                >
                  −
                </button>
                <span style={extraCount}>
                  {extraPeople === 0 ? "Sin personas extra" : `${extraPeople} persona${extraPeople > 1 ? "s" : ""} extra`}
                </span>
                <button
                  onClick={() => setExtraPeople(extraPeople + 1)}
                  disabled={extraMaxed}
                  style={{ ...extraBtn, opacity: extraMaxed ? 0.3 : 1 }}
                >
                  +
                </button>
              </div>
              {extraPeople > 0 && (
                <p style={extraPriceNote}>
                  {extraPeople} persona{extraPeople > 1 ? "s" : ""} extra × ${formatPrice(extraPrice)} = $
                  {formatPrice(extraPeople * extraPrice)}
                </p>
              )}
              <p style={personasNote}>
                Las personas adicionales están sujetas a disponibilidad. El costo se paga una vez confirmada tu reserva.
              </p>
            </>
          )}
        </section>

        <button
          onClick={handleContinue}
          disabled={!isFormComplete}
          className="vb-btn-primary"
          style={{
            ...cta,
            opacity: isFormComplete ? 1 : 0.4,
            cursor: isFormComplete ? "pointer" : "not-allowed"
          }}
        >
          Continuar
          <ArrowRight size={16} strokeWidth={2.5} />
        </button>
      </div>

      {showOneDateWarning && (
        <OneDateWarningModal
          categoryColor={categoryColor}
          onAddMore={() => { setShowOneDateWarning(false); setOpenCalendar(true) }}
          onContinueAnyway={handleContinueAnyway}
          onClose={() => setShowOneDateWarning(false)}
        />
      )}
    </>
  )
}
