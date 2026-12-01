import { NextRequest, NextResponse } from 'next/server';
import { getSupabase } from "@/lib/services/supabase"
import { expireStaleGuardianBookings } from "@/lib/services/guardian"
import { sendDocumentReminders } from "@/lib/services/documentReminder"
import { raiseAlert } from "@/lib/services/securityAlert"
import { safeEqualSecret } from "@/lib/utils/secretCompare"

// Rien ne faisait jamais passer une réservation confirmée à "completed" —
// ça restait un statut purement manuel (édité à la main dans Supabase), donc
// la timeline se figeait sur "confirmé" pour toujours et le flux d'avis
// (voir /api/booking/[bookingId]/review) ne se déclenchait jamais tout seul.
// Déclenché quotidiennement par vercel.json (crons) ; protégé par CRON_SECRET,
// que Vercel envoie automatiquement en "Authorization: Bearer <secret>" pour
// les requêtes cron — à définir dans les variables d'env du projet Vercel.
export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization')
    // Sans CRON_SECRET configuré, safeEqualSecret refuse tout (au lieu
    // d'accepter "Bearer undefined").
    const cronSecret = process.env.CRON_SECRET
    const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null
    if (!safeEqualSecret(bearer, cronSecret)) {
      await raiseAlert(getSupabase(), req, "bad_internal_secret", { target: "/api/cron/complete-bookings" })
      return NextResponse.json({ success: false, error: "UNAUTHORIZED" }, { status: 401 });
    }

    const supabase = getSupabase()

    // Date du jour à Bogotá (pas UTC) : une réservation dont le jour est
    // passé localement ne doit pas attendre le changement de date UTC.
    const todayBogota = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" })

    const { data, error } = await supabase
      .from("bookings")
      .update({ status: "completed" })
      .eq("status", "confirmed")
      .lt("requested_date", todayBogota)
      .select("id")

    if (error) {
      console.error("CRON COMPLETE BOOKINGS ERROR:", error)
      return NextResponse.json({ success: false, error: "SERVER_ERROR" }, { status: 500 });
    }

    // Filet de sécurité : clôture aussi les demandes d'adulte responsable
    // périmées (et prévient le bénéficiaire) même si personne n'ouvre l'app.
    const expiredGuardian = await expireStaleGuardianBookings(supabase)

    // Rappel J-1 « documents » (jamais bloquant ; une erreur ici ne doit pas
    // faire échouer la clôture des réservations).
    let remindersSent = 0
    try {
      remindersSent = await sendDocumentReminders(supabase)
    } catch (reminderError) {
      console.error("CRON DOC REMINDERS ERROR:", reminderError)
    }

    return NextResponse.json({
      success: true,
      completed: data?.length ?? 0,
      guardianExpired: expiredGuardian.length,
      docReminders: remindersSent,
    });

  } catch (error) {
    console.error("CRON COMPLETE BOOKINGS ERROR:", error)
    return NextResponse.json({ success: false, error: "SERVER_ERROR" }, { status: 500 });
  }
}
