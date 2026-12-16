import { NextResponse } from "next/server"
import { getSupabase } from "@/lib/services/supabase"
import { normalizeCode } from "@/lib/utils/normalizeCode"
import { isValidEmail } from "@/lib/utils/isValidEmail"
import { checkRateLimit, getClientIp } from "@/lib/utils/rateLimit"
import { generateSessionToken, hashSessionToken } from "@/lib/utils/sessionToken"
import { SESSION_VALIDITY_DAYS } from "@/lib/constants/session"
import { LEGAL_VERSION } from "@/lib/constants/legal"
import { isHoneyCode } from "@/lib/services/honeyCodes"
import { raiseAlert } from "@/lib/services/securityAlert"
import { sendWelcomeEmail } from "@/lib/services/beneficiaryEmail"
import { sendGuardianActivationEmail } from "@/lib/services/guardianEmail"
import { parseIsoBirthDate, isMinorBirthDate } from "@/lib/utils/age"
import { reportServerError } from "@/lib/services/errorAlert"
import { getCodePartner } from "@/lib/services/codePartner"

const RATE_LIMIT_MAX_ATTEMPTS = 5
const RATE_LIMIT_WINDOW_MINUTES = 15
const GLOBAL_RATE_LIMIT_MAX_ATTEMPTS = 100
const GLOBAL_RATE_LIMIT_WINDOW_MINUTES = 10

export async function POST(req: Request) {
  try {
    const body = await req.json()

    const codeInput = typeof body.codigo === "string" ? body.codigo : ""
    const name = typeof body.nombre === "string" ? body.nombre.trim().slice(0, 100) : ""
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase().slice(0, 100) : ""
    const aceptaTerminos = body.aceptaTerminos === true

    if (!codeInput || !name || !email) {
      return NextResponse.json({ success: false, error: "INVALID_INPUT" })
    }

    if (!aceptaTerminos) {
      return NextResponse.json({ success: false, error: "CONSENT_REQUIRED" })
    }

    if (!isValidEmail(email)) {
      return NextResponse.json({ success: false, error: "INVALID_EMAIL" })
    }

    const normalizedCode = normalizeCode(codeInput)
    const supabase = getSupabase()
    const ip = getClientIp(req)

    function rejected(error: string) {
      console.warn(`ACTIVATE REJECTED: ${error} ip=${ip} code=${normalizedCode}`)
      return NextResponse.json({ success: false, error })
    }

    const [ipAllowed, codeAllowed, globalAllowed] = await Promise.all([
      checkRateLimit(supabase, `ip:${ip}`, "activate", RATE_LIMIT_MAX_ATTEMPTS, RATE_LIMIT_WINDOW_MINUTES, { failClosed: true }),
      checkRateLimit(supabase, `code:${normalizedCode}`, "activate", RATE_LIMIT_MAX_ATTEMPTS, RATE_LIMIT_WINDOW_MINUTES, { failClosed: true }),
      checkRateLimit(supabase, "global", "activate", GLOBAL_RATE_LIMIT_MAX_ATTEMPTS, GLOBAL_RATE_LIMIT_WINDOW_MINUTES, { failClosed: true }),
    ])

    if (!ipAllowed || !codeAllowed || !globalAllowed) {
      return rejected("TOO_MANY_ATTEMPTS")
    }

    // Un code déjà activé n'a pas à fournir de date de naissance : la personne
    // qui se reconnecte (nouvel appareil) passe par ce même formulaire, et
    // l'âge ne sert qu'à la première activation. On le détecte avant de
    // valider l'âge ; la mise à jour atomique plus bas reste la vraie garde
    // contre une double activation.
    const { data: existingCode } = await supabase
      .from("activation_codes")
      .select("status")
      .eq("code_normalized", normalizedCode)
      .maybeSingle()
    // Faux code (piège) : alerte, puis la requête continue comme pour un code
    // "unused" (mêmes validations, mêmes erreurs de formulaire) pour ne rien
    // trahir — elle ne peut de toute façon jamais aboutir (voir plus bas).
    let isHoney = false
    if (!existingCode) {
      isHoney = await isHoneyCode(supabase, normalizedCode)
      if (!isHoney) {
        return rejected("INVALID")
      }
      await raiseAlert(supabase, req, "honey_code", { target: normalizedCode, note: "activate_code" })
    } else if (existingCode.status === "activated") {
      return rejected("ALREADY_ACTIVATED")
    }

    // Date de naissance : l'âge est toujours recalculé ici, jamais pris tel
    // quel du client. Un mineur doit être accompagné d'un adulte responsable
    // (nom + email différent du sien) dont la case de consentement ci-dessus
    // vaut autorisation.
    const birthDate = parseIsoBirthDate(body.fechaNacimiento)
    if (!birthDate) {
      return NextResponse.json({ success: false, error: "INVALID_BIRTHDATE" })
    }
    const isMinor = isMinorBirthDate(birthDate)
    const guardianName = isMinor && typeof body.guardianNombre === "string" ? body.guardianNombre.trim().slice(0, 100) : ""
    const guardianEmail =
      isMinor && typeof body.guardianEmail === "string" ? body.guardianEmail.trim().toLowerCase().slice(0, 100) : ""

    if (isMinor) {
      if (guardianName.length < 2) {
        return NextResponse.json({ success: false, error: "GUARDIAN_REQUIRED" })
      }
      if (!isValidEmail(guardianEmail)) {
        return NextResponse.json({ success: false, error: "INVALID_GUARDIAN_EMAIL" })
      }
      if (guardianEmail === email) {
        return NextResponse.json({ success: false, error: "GUARDIAN_SAME_EMAIL" })
      }
    }

    // Piège : tout le formulaire était valide, mais un faux code ne s'active
    // jamais. Même réponse qu'un code inconnu.
    if (isHoney) {
      return rejected("INVALID")
    }

    // Accord publicitaire facultatif, jamais pour un mineur.
    const aceptaNovedades = !isMinor && body.aceptaNovedades === true

    // Une seule mise à jour conditionnelle, atomique : impossible d'activer
    // deux fois le même code même sous requêtes concurrentes.
    const { data: activated, error: updateError } = await supabase
      .from("activation_codes")
      .update({
        status: "activated",
        beneficiary_name: name,
        beneficiary_email: email,
        activated_at: new Date().toISOString(),
        consent_terms_version: LEGAL_VERSION,
        consent_accepted_at: new Date().toISOString(),
        consent_accepted_ip: ip,
        marketing_consent: aceptaNovedades,
        marketing_consent_at: aceptaNovedades ? new Date().toISOString() : null,
        birth_date: birthDate,
        guardian_required: isMinor,
        guardian_name: isMinor ? guardianName : null,
        guardian_email: isMinor ? guardianEmail : null,
        guardian_consent_at: isMinor ? new Date().toISOString() : null,
        guardian_consent_ip: isMinor ? ip : null,
      })
      .eq("code_normalized", normalizedCode)
      .eq("status", "unused")
      .gt("expires_at", new Date().toISOString())
      .select("id")
      .maybeSingle()

    if (updateError) {
      reportServerError(req, "ACTIVATE UPDATE ERROR", updateError)
      return NextResponse.json({ success: false, error: "SERVER_ERROR" })
    }

    if (!activated) {
      const { data: existing } = await supabase
        .from("activation_codes")
        .select("status, expires_at")
        .eq("code_normalized", normalizedCode)
        .maybeSingle()

      if (!existing) {
        return rejected("INVALID")
      }

      if (existing.status === "activated") {
        return rejected("ALREADY_ACTIVATED")
      }

      if (new Date(existing.expires_at) < new Date()) {
        return rejected("EXPIRED")
      }

      return rejected("INVALID")
    }

    // Best-effort : sendWelcomeEmail() ne lève jamais (erreurs déjà
    // capturées et logguées à l'intérieur) — un échec Resend n'empêche donc
    // jamais l'activation d'aboutir. Attendu plutôt que lancé "en fond" :
    // une fonction serverless (Vercel) peut être arrêtée dès la réponse
    // envoyée, ce qui tuerait un envoi non attendu avant qu'il ne parte.
    await sendWelcomeEmail({ name, email, code: normalizedCode })

    if (isMinor) {
      await sendGuardianActivationEmail({
        guardianName,
        guardianEmail,
        beneficiaryName: name,
        code: normalizedCode,
      })
    }

    const token = generateSessionToken()
    const expiresAt = new Date(Date.now() + SESSION_VALIDITY_DAYS * 24 * 60 * 60 * 1000).toISOString()

    const { error: sessionError } = await supabase
      .from("activation_sessions")
      .insert({
        activation_code_id: activated.id,
        token_hash: hashSessionToken(token),
        expires_at: expiresAt,
      })

    if (sessionError) {
      reportServerError(req, "SESSION INSERT ERROR", sessionError)
      return NextResponse.json({ success: false, error: "SERVER_ERROR" })
    }

    const partner = await getCodePartner(supabase, normalizedCode)

    const response = NextResponse.json({ success: true, data: { token, expiresAt, codigo: normalizedCode, partner } })
    response.cookies.set("vb_session", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      expires: new Date(expiresAt),
      path: "/",
    })
    return response

  } catch (err) {
    reportServerError(req, "ACTIVATE API ERROR", err)
    return NextResponse.json({ success: false, error: "SERVER_ERROR" })
  }
}
