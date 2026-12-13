"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter, useParams, useSearchParams } from "next/navigation"
import Link from "next/link"
import Script from "next/script"
import { ChevronRight } from "lucide-react"
import BookingTimeline, { BookingStatus } from "@/components/ui/BookingTimeline"
import DynamicStatusBlock, { StatusAction } from "@/components/ui/DynamicStatusBlock"
import BrandRibbon from "@/components/ui/BrandRibbon"
import ReviewFlow, { saveReviewToApi } from "@/components/review/ReviewFlow"
import ExperienceSummaryCard from "@/components/list/ExperienceSummaryCard"
import { useUI, usePageReady } from "@/components/ui/UIContext"
import { fetchExperiences } from "@/lib/data/fetchExperiences"
import { buildCalendarLink } from "@/lib/utils/calendarLink"
import { formatLocalDate } from "@/lib/utils/formatLocalDate"
import { getWhatsAppLink } from "@/lib/constants/contact"
import { Booking } from "@/lib/data/types/booking"
import { Experience } from "@/lib/data/types"
import { ArrivalInfo } from "./_components/ArrivalInfo"
import { ExtraPeoplePaymentCard } from "./_components/ExtraPeoplePaymentCard"
import { GuardianPendingCard } from "./_components/GuardianPendingCard"
import { AlternativeProposalStep } from "./_components/AlternativeProposalStep"
import { RescheduleHistoryNote } from "./_components/RescheduleHistoryNote"
import MenuRecap from "@/components/menus/MenuRecap"
import { RejectAlternativeStep } from "./_components/RejectAlternativeStep"
import { errorContainer, errorCard, errorLogo, errorTitle, errorText, errorButton } from "./_components/styles"
import { reportError } from "@/lib/utils/reportError"

// Délai de la mise en scène "requested" → "waiting_provider" (voir l'effet
// progressReveal plus bas), ancré sur booking.requestedSeenAt.
const PROGRESS_REVEAL_DELAY_MS = 6000

// Nombre maximum d'ouvertures automatiques de la fenêtre d'avis par réservation
// (voir l'effet « Une fois l'expérience vécue » plus bas).
const REVIEW_AUTO_OPEN_MAX = 3

// Statuts "en confirmación" (requested/waiting_provider) partagent le même
// message : côté beneficiario, il n'y a rien à distinguer avant que le
// lugar confirme réellement — un seul texte "todo está bajo control" évite
// de laisser croire à une étape intermédiaire actionnable.
const CONFIRMING_HEADER = {
  title: "Estamos confirmando tu experiencia",
  subtitle: "Estamos coordinando con el lugar. Te avisaremos apenas esté confirmada.",
}

const HEADER_COPY: Record<BookingStatus, { title: string; subtitle: string }> = {
  requested: CONFIRMING_HEADER,
  waiting_provider: CONFIRMING_HEADER,
  // Ni "requested" ni un échec définitif : Vivabox continue à s'encargar de
  // esta reserva, on ne présente jamais ça comme "tu fecha no estaba
  // disponible" en gros titre.
  searching_alternative: {
    title: "Estamos buscando otra fecha para ti",
    subtitle: "La fecha que elegiste no estaba disponible. Estamos buscando otra opción para tu experiencia.",
  },
  alternative_proposed: { title: "Tenemos una nueva fecha para ti", subtitle: "La fecha que elegiste no estaba disponible, pero encontramos otra opción con el lugar." },
  confirmed: { title: "¡Tu experiencia está confirmada!", subtitle: "Ya tienes fecha y hora." },
  // Reste le texte "sûr" générique (pas de colonne cancellation_reason en
  // base) — voir CANCELLED_STEP dans BookingTimeline pour l'équivalent côté
  // timeline.
  rejected: { title: "Esta reserva fue cancelada", subtitle: "No pudimos encontrar una fecha que funcionara para esta experiencia." },
  done: { title: "Esperamos que la hayas disfrutado", subtitle: "Gracias por vivir esta experiencia con nosotros." },
}

export default function SeguimientoPage() {
  const { bookingId } = useParams() as { bookingId: string }
  // Courte référence à donner en cas de contact — plus simple à échanger
  // avec le support que l'UUID complet.
  const bookingRef = bookingId?.slice(0, 8).toUpperCase()
  const [booking, setBooking] = useState<Booking | null>(null)
  const [realExperience, setRealExperience] = useState<Experience | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reviewed, setReviewed] = useState(false)
  const [showReview, setShowReview] = useState(false)
  const [actionPending, setActionPending] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  // Écran "Prefiero otra fecha" (voir RejectAlternativeStep) : affiché à la
  // place de la proposition tant que le bénéficiaire n'a pas choisi une des
  // trois options. Réinitialisé dès qu'on quitte "alternative_proposed"
  // (effet plus bas) pour ne pas le retrouver affiché sur une prochaine
  // proposition.
  const [showRejectOptions, setShowRejectOptions] = useState(false)
  // Piloté par booking.requestedSeenAt (voir l'effet plus bas), lui-même figé
  // côté serveur à la 1ère fois où GET /api/booking/[bookingId] a vu cette
  // réservation en "requested" — ancre la mise en scène "Disponibilidad con
  // el lugar" sur un instant réel plutôt que sur le temps passé en continu
  // sur cette page : que le bénéficiaire reste ici, aille sur /experiencia ou
  // /ayuda puis revienne, ça s'active au même instant dans tous les cas.
  const [progressReveal, setProgressReveal] = useState(false)

  // Paiement du supplément "personas extra" — voir ExtraPeoplePaymentCard.
  const [widgetReady, setWidgetReady] = useState(false)
  const [payLoading, setPayLoading] = useState(false)
  const [payError, setPayError] = useState<string | null>(null)

  const { setActiveExperience, setHideNav } = useUI()
  const router = useRouter()
  const searchParams = useSearchParams()

  // Masquer/monther la navigation (inchangé)
  useEffect(() => {
    setHideNav(false)
    return () => setHideNav(false)
  }, [setHideNav])

  // Pas de loader plein écran : la page montre sa structure en attendant.
  usePageReady(true)

  // Charger la réservation depuis l'API (la session vit dans le cookie
  // vb_session, envoyé automatiquement — le middleware a déjà protégé
  // cette route en amont). Extrait en fonction réutilisable pour pouvoir
  // rafraîchir après une réponse à une date alternative (handleAction).
  const fetchBooking = useCallback(() => {
    // ?track=1 : seul appelant autorisé à figer tracking_first_seen_at côté
    // API (voir la garde `track` dans GET /api/booking/[bookingId]) — les
    // autres pages qui font le même GET (confirmacion, experiencia, ayuda)
    // ne doivent pas démarrer l'horloge des 6s avant que le bénéficiaire
    // n'ait réellement atteint cette page.
    // Une coupure d'un instant ne doit pas afficher l'écran d'erreur : un
    // second essai, puis seulement on le montre et on le signale.
    const load = (attempt: number): Promise<void> => {
      const fail = async (code: string, detail?: unknown) => {
        if (attempt === 1 && (code === "NETWORK_ERROR" || code === "SERVER_ERROR")) {
          await new Promise((resolve) => setTimeout(resolve, 1500))
          return load(2)
        }
        reportError("Suivi de réservation", code, { bookingId, detail })
        setError(code)
      }
      return fetch(`/api/booking/${bookingId}?track=1`)
        .then(res => res.json())
        .then(data => {
          if (!data.success || !data.data) return fail(data.error || "BOOKING_NOT_FOUND")
          setBooking(data.data)
          setError(null)
          // Miroir du statut dans localStorage : ClientLayout s'en sert pour
          // savoir si le blocage "retour" (vers /mapa, /lista, /favoritos,
          // /reservar/fechas) doit encore s'appliquer — il se lève dès que
          // la réservation est "rejected", pour ne pas coincer indéfiniment
          // un user qui veut repartir choisir une autre expérience.
          localStorage.setItem("currentBooking", JSON.stringify({ id: bookingId, status: data.data.status }))
        })
        .catch(err => {
          console.error("Error fetching booking:", err)
          return fail("NETWORK_ERROR", err)
        })
    }
    return load(1)
  }, [bookingId])

  useEffect(() => {
    fetchBooking().finally(() => setLoading(false))
  }, [fetchBooking])

  // Confirmation du paiement Wompi — appelée soit depuis le callback
  // synchrone du widget (carte, pas de redirection), soit depuis l'effet
  // ci-dessous qui lit ?id=... posé par Wompi lui-même au retour d'un
  // paiement PSE/Nequi (redirectUrl, voir POST .../pay). Le webhook côté
  // site vitrine reste la source de vérité ; cet appel ne fait que
  // rafraîchir l'écran plus vite, voir /api/booking/[bookingId]/verify-payment.
  const verifyPayment = useCallback((transactionId: string) => {
    setPayLoading(true)
    setPayError(null)
    return fetch(`/api/booking/${bookingId}/verify-payment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transactionId }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.status === "declined") {
          setPayError("No pudimos procesar tu pago. Puedes intentarlo de nuevo.")
        }
        if (data.success) return fetchBooking()
        reportError("Vérification du paiement", data.error, { bookingId })
      })
      .catch((err) => {
        console.error("Error verifying payment:", err)
        reportError("Vérification du paiement", "NETWORK_ERROR", { bookingId, detail: err })
        setPayError("No pudimos confirmar tu pago. Puedes intentarlo de nuevo.")
      })
      .finally(() => setPayLoading(false))
  }, [bookingId, fetchBooking])

  // Retour d'un paiement Wompi via redirection (PSE/Nequi) : Wompi ajoute
  // lui-même ?id=<transactionId> à la redirectUrl qu'on lui a passée (voir
  // POST .../pay) — jamais posé par cette app pour le flux carte synchrone
  // (voir handlePaySurplus, qui appelle verifyPayment directement).
  useEffect(() => {
    const txId = searchParams.get("id")
    if (txId) verifyPayment(txId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function handlePaySurplus() {
    if (payLoading || !widgetReady || !window.WidgetCheckout) return

    setPayLoading(true)
    setPayError(null)

    try {
      const res = await fetch(`/api/booking/${bookingId}/pay`, { method: "POST" })
      const data = await res.json()

      if (!data.success) {
        reportError("Paiement du supplément", data.error, { bookingId })
        setPayError("No pudimos iniciar el pago. Intenta de nuevo o contáctanos.")
        setPayLoading(false)
        return
      }

      const { publicKey, currency, amountInCents, reference, signature, redirectUrl } = data.wompi

      const checkout = new window.WidgetCheckout({
        currency,
        amountInCents,
        reference,
        publicKey,
        redirectUrl,
        signature: { integrity: signature },
      })

      checkout.open((result) => {
        // Widget fermé sans compléter (carte abandonnée, etc.) — on reste
        // sur cette page, extra_payment_status reste "pending".
        if (!result?.transaction) {
          setPayLoading(false)
          return
        }
        verifyPayment(result.transaction.id)
      })
    } catch (err) {
      console.error("Error starting payment:", err)
      reportError("Paiement du supplément", "NETWORK_ERROR", { bookingId, detail: err })
      setPayError("Error de conexión. Intenta de nuevo.")
      setPayLoading(false)
    }
  }

  useEffect(() => {
    if (booking?.status !== "alternative_proposed") setShowRejectOptions(false)
  }, [booking?.status])

  // Tant que l'adulte n'a pas répondu, on relit la réservation régulièrement :
  // la page passe d'elle-même à "confirmando" (ou "cancelada") dès sa réponse.
  const guardianWaiting = booking?.guardianStatus === "pending"
  useEffect(() => {
    if (!guardianWaiting) return
    const t = setInterval(() => {
      fetchBooking()
    }, 15_000)
    return () => clearInterval(t)
  }, [guardianWaiting, fetchBooking])

  async function resendGuardian(email?: string): Promise<string | null> {
    try {
      const res = await fetch(`/api/booking/${bookingId}/guardian`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(email ? { email } : {}),
      })
      const data = await res.json()
      if (data.success) {
        await fetchBooking()
        return null
      }
      reportError("Renvoi de l'email à l'adulte", data.error, { bookingId })
      switch (data.error) {
        case "TOO_SOON":
          return "Espera unos minutos antes de reenviarlo."
        case "INVALID_GUARDIAN_EMAIL":
          return "Ese email no es válido."
        case "GUARDIAN_SAME_EMAIL":
          return "El email del adulto debe ser distinto al tuyo."
        case "NOT_PENDING":
          await fetchBooking()
          return "Esta solicitud ya no está pendiente."
        default:
          return "No pudimos reenviarlo. Intenta de nuevo."
      }
    } catch (err) {
      reportError("Renvoi de l'email à l'adulte", "NETWORK_ERROR", { bookingId, detail: err })
      return "Error de conexión. Intenta de nuevo."
    }
  }

  // Charger l'expérience complète à partir du snapshot ou de l'experienceId
  useEffect(() => {
    if (!booking?.experienceId) return
    fetchExperiences().then(list => {
      const found = list.find(e => e.id === booking.experienceId)
      if (found) setRealExperience(found)
    })
  }, [booking])

  // Mise en scène : "requested" bascule visuellement vers "waiting_provider"
  // PROGRESS_REVEAL_DELAY_MS après booking.requestedSeenAt (figé côté
  // serveur, voir GET /api/booking/[bookingId]) pour donner une sensation de
  // progrès, même si le statut réel en base reste "requested" — le backend
  // n'a pas d'état "waiting_provider" à proprement parler, donc ce booléen ne
  // pilote que l'affichage (status ci-dessous), jamais la vraie donnée.
  // Ancré sur requestedSeenAt (instant serveur) plutôt que sur le montage de
  // ce composant : si le délai est déjà écoulé (ex. retour après être allé
  // sur /experiencia), on révèle immédiatement au lieu de relancer 6s.
  useEffect(() => {
    if (progressReveal || booking?.status !== "requested" || !booking.requestedSeenAt) return
    const remaining = PROGRESS_REVEAL_DELAY_MS - (Date.now() - new Date(booking.requestedSeenAt).getTime())
    if (remaining <= 0) {
      setProgressReveal(true)
      return
    }
    const t = setTimeout(() => setProgressReveal(true), remaining)
    return () => clearTimeout(t)
  }, [booking?.status, booking?.requestedSeenAt, progressReveal])

  // Une fois l'expérience vécue, on regarde si un avis a déjà été laissé
  // (pour afficher le message de remerciement plutôt que de redemander). S'il
  // n'y en a aucun, la fenêtre d'avis s'ouvre d'elle-même — cette page est le
  // premier écran après l'expérience (le proxy y renvoie les réservations
  // confirmées/terminées). Au plus REVIEW_AUTO_OPEN_MAX ouvertures automatiques
  // par réservation, comptées dans ce navigateur ; le bouton « Dejar opinión »
  // reste toujours disponible. Un avis déjà commencé (note enregistrée) ne
  // rouvre rien.
  useEffect(() => {
    if (booking?.status !== "done") return
    let cancelled = false
    fetch(`/api/booking/${bookingId}/review`)
      .then(res => res.json())
      .then(data => {
        if (cancelled || !data.success) return
        if (data.data) {
          setReviewed(true)
          return
        }
        try {
          const key = `vb_review_prompts_${bookingId}`
          const shown = Number(localStorage.getItem(key) || 0)
          if (shown >= REVIEW_AUTO_OPEN_MAX) return
          localStorage.setItem(key, String(shown + 1))
        } catch {
          // Stockage indisponible (navigation privée) : on ouvre quand même.
        }
        setShowReview(true)
      })
      .catch(err => console.error("Error fetching review status:", err))
    return () => {
      cancelled = true
    }
  }, [booking?.status, bookingId])

  async function handleAction(action: StatusAction) {
    if (action === "leave_review") {
      setShowReview(true)
      return
    }

    // Concierge : ouvre WhatsApp directement, pas d'appel API — le dossier
    // de réservation n'est pas touché, c'est juste un canal d'aide humaine.
    if (action === "talk_to_vivabox") {
      window.open(
        getWhatsAppLink(`Hola, necesito ayuda con mi reserva (referencia ${bookingRef}).`),
        "_blank"
      )
      return
    }

    // "choose_new_experience" est déclenché depuis plusieurs écrans, mais
    // appelle l'API dans tous les cas (voir respond-alternative) :
    // - "alternative_proposed" (refus définitif après avoir vu l'écran
    //   "Podemos seguir buscando") : la réservation est encore active, on
    //   l'annule réellement — d'où la confirmation.
    // - "rejected" (booking déjà status "cancelled") : rien à annuler, mais
    //   on doit quand même la marquer "vue" côté API (→ "cancelled_seen")
    //   pour qu'elle arrête de réapparaître à chaque chargement de l'app
    //   (voir /api/codigo/context, dont la requête ignore "cancelled_seen").
    //   Pas de confirmation ici : il n'y a plus rien à perdre.
    if (action === "choose_new_experience" && booking?.status === "alternative_proposed") {
      if (!window.confirm("¿Elegir otra experiencia? Esta reserva se cancelará.")) return
    }

    setActionError(null)
    setActionPending(true)
    try {
      const apiAction =
        action === "accept_alternative" ? "accept" : action === "keep_searching" ? "keep_searching" : "cancel"
      const res = await fetch(`/api/booking/${bookingId}/respond-alternative`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: apiAction }),
      })
      const data = await res.json()

      if (!data.success) {
        reportError("Réponse à la date proposée", data.error, { bookingId })
        setActionError("No pudimos procesar tu respuesta. Intenta de nuevo o contáctanos.")
        return
      }

      if (action === "choose_new_experience") {
        // La réservation vient d'être marquée "cancelled_seen" côté API : ce
        // n'est plus "la" réservation en cours, donc plus rien à protéger —
        // on efface le miroir pour que ClientLayout cesse de bloquer un
        // retour arrière vers /mapa (sinon il resterait bloqué sur l'ancien
        // statut "rejected" jusqu'au prochain fetchBooking).
        localStorage.removeItem("currentBooking")
        // Navigation "dure" et non router.push : le middleware a très
        // probablement déjà redirigé /mapa vers cette même page de suivi un
        // peu plus tôt dans cette session (juste après la reconnexion, tant
        // que la réservation était encore "cancelled" et pas "cancelled_seen")
        // — le Router Cache du client a mémorisé ce résultat pour /mapa et le
        // rejouerait tel quel avec router.push, sans repasser par le
        // middleware qui verrait pourtant le nouveau statut. Même correctif
        // que app/activacion-completa/page.tsx (handleContinue).
        window.location.href = "/mapa"
      } else {
        setShowRejectOptions(false)
        await fetchBooking()
      }
    } catch (err) {
      console.error("Error responding to alternative date:", err)
      reportError("Réponse à la date proposée", "NETWORK_ERROR", { bookingId, detail: err })
      setActionError("No pudimos procesar tu respuesta. Intenta de nuevo o contáctanos.")
    } finally {
      setActionPending(false)
    }
  }

  // États de chargement et d'erreur
  if (loading) {
    return (
      <div
        role="status"
        aria-label="Cargando"
        className="animate-pulse"
        style={{ minHeight: "100vh", background: "#FAF8F5" }}
      >
        <BrandRibbon />
        <div style={{ padding: "16px" }}>
          {[
            { width: "70%", height: 26, marginBottom: 10 },
            { width: "90%", height: 14, marginBottom: 22 },
            { width: "100%", height: 120, marginBottom: 18 },
            { width: "100%", height: 220, marginBottom: 0 },
          ].map((block, i) => (
            <div key={i} style={{ ...block, borderRadius: 12, background: "#ECE9E3" }} />
          ))}
        </div>
      </div>
    )
  }

  if (error || !booking) {
    return (
      <div style={errorContainer}>
        <div style={errorCard}>
          {/* eslint-disable-next-line @next/next/no-img-element -- SVG/icône : next/image n'optimise pas les SVG */}
          <img src="/logo/LogoVivaboxSVG.svg" alt="Vivabox" style={errorLogo} />
          <h1 style={errorTitle}>No pudimos cargar tu reserva</h1>
          <p style={errorText}>Por favor, intenta de nuevo más tarde o contáctanos si el problema continúa.</p>
          <button
            className="vb-btn-primary"
            onClick={() => {
              setLoading(true)
              fetchBooking().finally(() => setLoading(false))
            }}
            style={errorButton}
          >
            Reintentar
          </button>
          <button
            onClick={() => router.push("/mapa")}
            style={{ marginTop: 14, background: "none", border: "none", fontSize: 14, textDecoration: "underline", cursor: "pointer", color: "#666" }}
          >
            Volver al mapa
          </button>
        </div>
      </div>
    )
  }

  const status: BookingStatus =
    booking.status === "requested" && progressReveal ? "waiting_provider" : booking.status
  const exp = booking.experienceSnapshot
  const hideDates = status === "alternative_proposed" || status === "searching_alternative" || status === "rejected"

  const badgeMap: Record<string, string | null> = {
    requested: "Confirmando",
    waiting_provider: "Confirmando",
    searching_alternative: "Buscando otra fecha",
    alternative_proposed: "Nueva fecha propuesta",
    confirmed: "Reservado",
    rejected: "Cancelada",
    done: null,
  }

  // Bénéficiaire mineur : réservation en attente de l'adulte, ou close parce
  // qu'il a refusé / n'a pas répondu à temps (status "rejected" côté timeline,
  // mais avec un texte qui dit la vraie raison).
  const guardianPending = booking.guardianStatus === "pending"
  const guardianClosed = status === "rejected" && (booking.guardianStatus === "declined" || booking.guardianStatus === "expired")
  const guardianFirst = booking.guardian?.name?.split(" ")[0] || "tu adulto responsable"

  const header = guardianPending
    ? {
        title: "Falta la confirmación de un adulto",
        subtitle: `Necesitamos que ${guardianFirst} confirme tu solicitud para poder coordinar con el lugar.`,
      }
    : guardianClosed
      ? booking.guardianStatus === "declined"
        ? { title: "Esta solicitud no fue autorizada", subtitle: `${guardianFirst} no autorizó esta reserva. Tu código sigue activo: puedes elegir otra experiencia.` }
        : { title: "La solicitud venció", subtitle: `${guardianFirst} no alcanzó a confirmar a tiempo. Tu código sigue activo: puedes volver a elegir.` }
      : HEADER_COPY[status]
  const calendarLink = status === "confirmed" ? buildCalendarLink(booking.date, booking.time, exp.title, booking.place?.address) : ""
  // Affichage seulement : jamais l'ISO brut ("2026-08-26") dans la carte —
  // buildCalendarLink ci-dessus continue de recevoir booking.date tel quel.
  const displayDate = booking.date
    ? formatLocalDate(booking.date, { day: "numeric", month: "long" }).replace(/^./, c => c.toUpperCase())
    : booking.date

  return (
    <div style={{ background: "#FAF8F5", minHeight: "100vh" }}>
      <Script
        src="https://checkout.wompi.co/widget.js"
        strategy="afterInteractive"
        onLoad={() => setWidgetReady(true)}
      />
      <BrandRibbon />
      <div style={{ padding: "16px 16px 120px" }}>
        <h1 style={{ marginTop: 0, marginBottom: 4, fontSize: 24, fontWeight: 600 }}>
          {header.title}
        </h1>
        <p style={{ marginBottom: 18, color: "#666", fontSize: 14 }}>
          {header.subtitle}
        </p>

      <div style={{ marginBottom: 18 }}>
        <ExperienceSummaryCard
          title={exp.title}
          location={exp.zone}
          image={exp.image}
          // La date/heure originale n'est plus affichée ici pour ces statuts :
          // pour "alternative_proposed", la nouvelle carte "Nueva fecha" juste
          // en dessous rendrait deux dates visibles en même temps ; pour
          // "searching_alternative", la date demandée est par définition déjà
          // passée (c'est ce qui déclenche cet état) — l'afficher laisserait
          // croire à une date encore valide ; pour "rejected", ce n'était
          // qu'une date demandée/intentée, jamais confirmée — l'afficher à
          // côté du badge "Cancelada" la ferait lire comme une date acquise.
          date={hideDates ? undefined : displayDate}
          format={realExperience?.format}
          time={hideDates ? undefined : booking.time}
          requestedDates={hideDates ? undefined : booking.requestedDates}
          datesHeading={status === "confirmed" || status === "done" ? "Fecha" : "Fechas propuestas"}
          category={exp.category}
          badge={guardianPending ? "Esperando confirmación" : badgeMap[status]}
          onClick={() => {
            if (realExperience) {
              setActiveExperience(realExperience)
              router.push("/experiencia")
            }
          }}
        />
      </div>

      {status === "confirmed" && booking.extraPeople > 0 && booking.extraAmount && (
        <ExtraPeoplePaymentCard
          extraPeople={booking.extraPeople}
          extraAmount={booking.extraAmount}
          paid={booking.extraPaymentStatus === "paid"}
          onlinePayment={booking.extraPaymentOnline}
          widgetReady={widgetReady}
          loading={payLoading}
          error={payError}
          onPay={handlePaySurplus}
        />
      )}

      <RescheduleHistoryNote history={booking.rescheduleHistory} />

      {!!booking.menus?.length && status !== "rejected" && status !== "done" && (
        <MenuRecap
          bookingId={bookingId}
          choices={booking.menus}
          menus={realExperience?.menus}
          editable={booking.menusEditable}
          onSaved={fetchBooking}
        />
      )}

      {guardianPending && (
        <GuardianPendingCard
          guardian={booking.guardian}
          expiresAt={booking.guardianExpiresAt}
          lastSentAt={booking.guardianLastSentAt}
          onResend={resendGuardian}
        />
      )}

      {/* La timeline suit toujours directement la carte expérience, pour
          tous les statuts — c'est elle qui porte l'état de la réservation.
          Pour "alternative_proposed", la proposition et la décision sont
          intégrées dans son étape active via `activeContent` au lieu d'un
          bloc séparé (voir AlternativeProposalStep plus haut). */}
      {!guardianPending && <BookingTimeline
        status={status}
        category={exp.category}
        // Les contrôles de dev ne sont plus nécessaires car les statuts viennent du backend
        onNext={undefined}
        onPrev={undefined}
        activeContent={
          status === "alternative_proposed" ? (
            showRejectOptions ? (
              <RejectAlternativeStep
                onKeepSearching={() => handleAction("keep_searching")}
                onTalkToVivabox={() => handleAction("talk_to_vivabox")}
                onChooseNew={() => handleAction("choose_new_experience")}
                pending={actionPending}
                error={actionError}
              />
            ) : (
              <AlternativeProposalStep
                proposal={{ date: booking.proposedDate, moment: booking.proposedMoment, hour: booking.proposedHour }}
                onAccept={() => handleAction("accept_alternative")}
                onReject={() => setShowRejectOptions(true)}
                pending={actionPending}
                error={actionError}
              />
            )
          ) : undefined
        }
      />}

      {!guardianPending && status !== "alternative_proposed" && (
        <div style={{ marginTop: 28 }}>
          <DynamicStatusBlock
            status={status}
            onAction={handleAction}
            reviewed={reviewed}
            actionPending={actionPending}
          />
          {actionError && (
            <p style={{ marginTop: 10, fontSize: 13, color: "#B42318", textAlign: "center" }}>{actionError}</p>
          )}
        </div>
      )}

      {status === "confirmed" && (
        <ArrivalInfo place={booking.place ?? null} firstName={booking.beneficiaryFirstName ?? ""} experience={realExperience} />
      )}

      {calendarLink && (
        <div style={{ marginTop: 28, textAlign: "center" }}>
          <a
            href={calendarLink}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "inline-block",
              padding: "9px 16px",
              borderRadius: 999,
              background: "#F3EFEA",
              color: "#333",
              fontSize: 13,
              fontWeight: 500,
              textDecoration: "none",
            }}
          >
            Añadir al calendario
          </a>
        </div>
      )}

      <div style={{ marginTop: 24, textAlign: "center" }}>
        <Link
          href="/ayuda"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            fontSize: 13,
            color: "#777",
            textDecoration: "none",
          }}
        >
          ¿Necesitas ayuda?
          <ChevronRight size={14} />
        </Link>
        <div style={{ marginTop: 6, fontSize: 11, color: "#aaa" }}>
          Referencia: {bookingRef}
        </div>
      </div>

      {showReview && (
        <ReviewFlow
          experienceTitle={exp.title}
          save={saveReviewToApi(bookingId)}
          onRated={() => setReviewed(true)}
          onClose={() => setShowReview(false)}
        />
      )}
      </div>
    </div>
  )
}

