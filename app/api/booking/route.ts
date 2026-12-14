import { NextRequest, NextResponse, after } from 'next/server';
import { getSupabase } from "@/lib/services/supabase"
import { hashSessionToken } from "@/lib/utils/sessionToken"
import { checkRateLimit, getClientIp } from "@/lib/utils/rateLimit"
import { sendBeneficiaryBookingEmail } from "@/lib/services/beneficiaryEmail"
import { sendGuardianBookingRequestEmail } from "@/lib/services/guardianEmail"
import { newGuardianLink } from "@/lib/services/guardian"
import { loadPublishedExperiences } from "@/lib/services/experienceCatalog"
import {
  getBookingRequirements,
  hasAnyRequirement,
  parseGuestDetails,
  type GuestDetails,
} from "@/lib/constants/bookingFields"
import { parseMenuChoices, withMenuSummary, type StoredMenuChoice } from "@/lib/constants/menus"
import { clampExtraPeople, getBaseCapacity, getExtraPersonPrice } from "@/lib/constants/pricing"
import { reportServerError } from "@/lib/services/errorAlert"

const UNIQUE_VIOLATION = "23505"

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const token = req.headers.get('authorization')?.replace('Bearer ', '')
                  || req.cookies.get('vb_session')?.value;
    if (!token) {
      return NextResponse.json({ success: false, error: "NO_TOKEN" }, { status: 401 });
    }

    // Une vraie personne crée très peu de réservations : 20/heure par IP
    // bloque un script qui spammerait l'équipe d'emails/demandes.
    const bookingAllowed = await checkRateLimit(getSupabase(), `ip:${getClientIp(req)}`, "booking_create", 20, 60)
    if (!bookingAllowed) {
      return NextResponse.json({ success: false, error: "TOO_MANY_ATTEMPTS" }, { status: 429 });
    }

    const experienceCode = typeof body.experienciaId === "string" ? body.experienciaId.trim() : ""
    const requestedDate = typeof body.fechaDeseada === "string" ? body.fechaDeseada : null
    // Jusqu'à 3 options de date proposées par le bénéficiaire (voir MAX_DATES
    // dans app/reservar/fechas/page.tsx) — stockées à part de requested_date
    // (qui reste la date active/effective utilisée par confirm/reschedule/cron)
    // pour que l'équipe les voie toutes côté /pedidos.
    const requestedDates = Array.isArray(body.fechasDeseadas)
      ? body.fechasDeseadas.filter((d: unknown): d is string => typeof d === "string" && d.length > 0).slice(0, 3)
      : requestedDate ? [requestedDate] : null
    const requestedExtra = Number(body.extraPeople ?? 0)
    const mensaje = typeof body.mensaje === "string" ? body.mensaje : ""
    const whatsapp = typeof body.whatsapp === "string" ? body.whatsapp.trim().slice(0, 30) : ""
    if (!experienceCode) {
      return NextResponse.json({ success: false, error: "INVALID_INPUT" });
    }

    // Données demandées selon la catégorie (document, intolérances, santé...) —
    // voir lib/constants/bookingFields.ts. Catégorie/activité relues côté
    // serveur pour ne pas dépendre de ce qu'envoie le client. Si le catalogue
    // est indisponible on n'enregistre rien plutôt que de bloquer la
    // réservation — sauf avec des personnes en plus : sans la fiche, le
    // supplément serait perdu.
    let guestDetails: GuestDetails | null = null
    let menuChoices: StoredMenuChoice[] | null = null
    let cantidadPersonas = body.cantidadPersonas
    let extraPeople = 0
    let extraUnitPrice: number | null = null
    try {
      const experiences = await loadPublishedExperiences()
      const exp = experiences.find((e) => e.id === experienceCode)
      if (exp) {
        // Le prix, le maximum et le nombre total viennent de la fiche, jamais
        // du client.
        if (requestedExtra !== clampExtraPeople(exp, requestedExtra)) {
          return NextResponse.json({ success: false, error: "INVALID_EXTRA_PEOPLE" });
        }
        extraPeople = requestedExtra
        extraUnitPrice = extraPeople > 0 ? getExtraPersonPrice(exp) : null
        cantidadPersonas = getBaseCapacity(exp) + extraPeople
        const people = cantidadPersonas
        const requirements = getBookingRequirements(exp.category, exp.activity_key, people)
        if (hasAnyRequirement(requirements)) {
          guestDetails = parseGuestDetails(requirements, body.guestDetails)
          if (!guestDetails) {
            return NextResponse.json({ success: false, error: "INVALID_GUEST_DETAILS" });
          }
        }
        if (exp.menus?.length) {
          // Un menu par personne ; le nombre de personnes vient du format de
          // l'expérience et des extras, comme à l'écran.
          menuChoices = parseMenuChoices(exp.menus, body.menus, Number.isFinite(people) ? people : 1)
          if (!menuChoices) {
            return NextResponse.json({ success: false, error: "INVALID_MENUS" });
          }
        }
      } else {
        console.error(`BOOKING: experience not found in catalog, code=${experienceCode}`)
      }
    } catch (catalogError) {
      reportServerError(req, "BOOKING CATALOG LOOKUP ERROR", catalogError)
    }

    if (requestedExtra !== 0 && extraUnitPrice === null) {
      return NextResponse.json({ success: false, error: "SERVER_ERROR" });
    }

    // La table bookings n'a pas de colonne dédiée au nombre de personnes ni
    // au WhatsApp du bénéficiaire — repliés dans message pour ne pas modifier
    // le schéma partagé avec le site vitrine (même logique que Horario avant).
    const message = [mensaje, cantidadPersonas ? `Personas: ${cantidadPersonas}` : null, whatsapp ? `WhatsApp: ${whatsapp}` : null]
      .filter(Boolean)
      .join(" · ")
      .slice(0, 500)

    const supabase = getSupabase()

    const { data: session, error: sessionError } = await supabase
      .from("activation_sessions")
      .select("activation_code_id, expires_at, revoked_at")
      .eq("token_hash", hashSessionToken(token))
      .maybeSingle()

    if (sessionError) {
      reportServerError(req, "BOOKING SESSION FETCH ERROR", sessionError)
      return NextResponse.json({ success: false, error: "SERVER_ERROR" });
    }

    if (!session || session.revoked_at || new Date(session.expires_at) < new Date()) {
      return NextResponse.json({ success: false, error: "INVALID_SESSION" });
    }

    const { data: activationCode, error: codeError } = await supabase
      .from("activation_codes")
      .select("status, guardian_required, guardian_email, marketing_consent")
      .eq("id", session.activation_code_id)
      .maybeSingle()

    if (codeError || !activationCode || activationCode.status !== "activated") {
      return NextResponse.json({ success: false, error: "CANNOT_BOOK" });
    }

    // Bénéficiaire mineur : la réservation naît "pending_guardian" (invisible
    // pour l'équipe) et n'avance qu'une fois l'adulte responsable confirmé,
    // via le lien envoyé par email (voir lib/services/guardian.ts).
    const needsGuardian = activationCode.guardian_required === true
    if (needsGuardian && !activationCode.guardian_email) {
      reportServerError(req, "BOOKING GUARDIAN EMAIL MISSING", `code=${session.activation_code_id}`)
      return NextResponse.json({ success: false, error: "SERVER_ERROR" });
    }
    const guardianLink = needsGuardian ? newGuardianLink() : null

    const { data: booking, error: insertError } = await supabase
      .from("bookings")
      .insert({
        activation_code_id: session.activation_code_id,
        experience_code: experienceCode,
        requested_date: requestedDate,
        requested_dates: requestedDates,
        message: menuChoices ? withMenuSummary(message, menuChoices) : message,
        extra_people: extraPeople,
        extra_people_unit_price: extraUnitPrice,
        extra_people_amount: extraUnitPrice === null ? null : extraPeople * extraUnitPrice,
        ...(guestDetails || menuChoices
          ? { guest_details: { ...guestDetails, ...(menuChoices ? { menus: menuChoices } : {}) } }
          : {}),
        ...(guardianLink
          ? {
              status: "pending_guardian",
              guardian_status: "pending",
              guardian_token_hash: guardianLink.tokenHash,
              guardian_requested_at: new Date().toISOString(),
              guardian_expires_at: guardianLink.expiresAt,
              guardian_last_sent_at: new Date().toISOString(),
            }
          : {}),
      })
      .select("id")
      .single()

    if (insertError) {
      if (insertError.code === UNIQUE_VIOLATION) {
        return NextResponse.json({ success: false, error: "ALREADY_HAS_BOOKING" });
      }
      reportServerError(req, "BOOKING INSERT ERROR", insertError)
      return NextResponse.json({ success: false, error: "SERVER_ERROR" });
    }

    // Best-effort, envoyé après la réponse pour ne pas faire attendre la
    // personne : `after` garde la fonction serverless active jusqu'à la fin.
    // La création est déjà actée en base à ce stade.
    after(async () => {
      // Le numéro ne sert aux nouveautés que si la personne l'a accepté à
      // l'activation ; sinon il reste dans le message de la réservation.
      if (whatsapp && activationCode.marketing_consent === true) {
        const { error: phoneError } = await supabase
          .from("activation_codes")
          .update({ beneficiary_phone: whatsapp })
          .eq("id", session.activation_code_id)
        if (phoneError) reportServerError(req, "BOOKING MARKETING PHONE ERROR", phoneError)
      }

      if (guardianLink) {
        await sendGuardianBookingRequestEmail(supabase, booking.id, guardianLink.token, guardianLink.tokenHash.slice(0, 12))
      } else {
        await sendBeneficiaryBookingEmail(supabase, booking.id, "booking_received")
      }
    })

    return NextResponse.json({ success: true, bookingId: booking.id });

  } catch (error) {
    reportServerError(req, "BOOKING ERROR", error)
    return NextResponse.json({ success: false, error: "SERVER_ERROR" }, { status: 500 });
  }
}
