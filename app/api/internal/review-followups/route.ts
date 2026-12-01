import { NextRequest, NextResponse } from "next/server"
import { getSupabase } from "@/lib/services/supabase"
import { raiseAlert } from "@/lib/services/securityAlert"
import { safeEqualSecret } from "@/lib/utils/secretCompare"
import { listReviewFollowups } from "@/lib/services/reviewFollowups"

// Liste pour l'équipe : réservations terminées (10 derniers jours) sans avis,
// avec le message WhatsApp préparé et le lien wa.me. Lecture seule, aucun
// envoi. Protégée par INTERNAL_API_SECRET (header x-internal-secret), comme
// /api/internal/booking-notify ; sans secret configuré, tout est refusé.
//   ?format=csv pour ouvrir dans un tableur.
export async function GET(req: NextRequest) {
  try {
    if (!safeEqualSecret(req.headers.get("x-internal-secret"), process.env.INTERNAL_API_SECRET)) {
      await raiseAlert(getSupabase(), req, "bad_internal_secret", { target: "/api/internal/review-followups" })
      return NextResponse.json({ success: false, error: "UNAUTHORIZED" }, { status: 401 })
    }

    const followups = await listReviewFollowups(getSupabase())

    if (req.nextUrl.searchParams.get("format") === "csv") {
      const esc = (v: string | null) => `"${(v ?? "").replace(/"/g, '""')}"`
      const lines = [
        "nombre,experiencia,fecha,telefono,correo_enviado,enlace_whatsapp",
        ...followups.map((f) =>
          [f.name, f.experience, f.date, f.phone, f.emailSentAt, f.whatsappUrl].map(esc).join(",")
        ),
      ]
      return new NextResponse(lines.join("\n"), {
        headers: { "content-type": "text/csv; charset=utf-8", "cache-control": "no-store" },
      })
    }

    return NextResponse.json({ success: true, data: followups }, { headers: { "cache-control": "no-store" } })
  } catch (error) {
    console.error("REVIEW FOLLOWUPS ERROR:", error)
    return NextResponse.json({ success: false, error: "SERVER_ERROR" }, { status: 500 })
  }
}
