// Emails « ¿Cómo te fue? » (demande puis relance, envoyés par reviewRequest.ts).
// La personne répond depuis l'email : trois pastilles, chacune un lien vers
// /opinion/<jeton>?nota=…, où la réponse arrive présélectionnée. Mise en page
// en tableaux (Gmail et Outlook ignorent les grilles CSS) ; les images viennent
// de scripts/email-assets.mjs, et les pastilles restent lisibles sans elles.

import emailPhotos from "@/lib/data/emailPhotos.json"
import { APP_URL } from "@/lib/constants/site"
import { whatsappLink } from "@/lib/constants/whatsapp"
import type { ReviewNota } from "@/lib/utils/reviewNota"
import { escapeHtml } from "./email"
import type { Content } from "./beneficiaryEmail"

const LOGO_URL = "https://www.vivabox.com.co/images/email/vivabox-logo-full.png"
const NAVY = "#152F40"

const MOODS: { nota: ReviewNota; label: string; bg: string; color: string }[] = [
  { nota: 5, label: "Me encantó", bg: "#DAF5E3", color: "#14532D" },
  { nota: 3, label: "Estuvo bien", bg: "#FDECC8", color: "#92400E" },
  { nota: 1, label: "No fue lo que esperaba", bg: "#FCDEDE", color: "#991B1B" },
]

export type ReviewEmailKind = "request" | "reminder"

// Copie JPG de la photo de l'expérience, ou null (expérience sans copie : voir
// scripts/email-assets.mjs). `image` = chemin du catalogue.
export function emailPhotoUrl(image: string | undefined): string | null {
  const copy = image ? (emailPhotos as Record<string, string>)[image] : undefined
  return copy ? `${APP_URL}${copy}` : null
}

// Version carrée de la même copie, pour la vignette de la relance.
export function emailThumbUrl(image: string | undefined): string | null {
  return emailPhotoUrl(image)?.replace(/\.jpg$/, "-carre.jpg") ?? null
}

type Params = {
  kind: ReviewEmailKind
  firstName: string
  experienceTitle: string
  image?: string
  reviewUrl: string
}

function moodTable(reviewUrl: string): string {
  const cells = MOODS.map(
    (m) => `
        <td width="33%" valign="top" style="padding:0 4px">
          <a href="${reviewUrl}?nota=${m.nota}" style="display:block;background:${m.bg};border-radius:18px;padding:16px 4px 14px;text-align:center;text-decoration:none;color:${m.color}">
            <img src="${APP_URL}/image/email/nota-${m.nota}.png" alt="" width="46" height="46" style="display:block;border:0;margin:0 auto 10px">
            <span style="display:block;min-height:34px;font-size:14px;line-height:1.2;font-weight:700;color:${m.color}">${m.label}</span>
          </a>
        </td>`
  ).join("")
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#FFFCF9" style="table-layout:fixed;margin:0 -4px"><tr>${cells}
      </tr></table>`
}

export function buildReviewEmail({ kind, firstName, experienceTitle, image, reviewUrl }: Params): Content {
  const isRequest = kind === "request"
  const subject = isRequest
    ? `${firstName ? `${firstName}, ¿cómo` : "¿Cómo"} te fue en "${experienceTitle}"?`
    : `Un toque y listo — ${experienceTitle}`
  const preheader = isRequest
    ? "Responde con un toque. Menos de un minuto."
    : `Tu opinión sobre ${experienceTitle}. Último recordatorio.`
  const title = isRequest ? (firstName ? `${firstName}, ¿cómo te fue?` : "¿Cómo te fue?") : "¿Sin tiempo? Un toque basta."
  const note = isRequest
    ? "4 preguntas · 1 minuto · sin iniciar sesión"
    : "Lo demás es opcional. Es el último recordatorio."

  const photo = emailPhotoUrl(image)
  const thumb = emailThumbUrl(image)
  const safeTitle = escapeHtml(experienceTitle)

  const hero =
    photo && isRequest
      ? `<img src="${photo}" alt="${safeTitle}" width="520" style="display:block;border:0;width:100%;height:auto;border-radius:20px 20px 0 0">`
      : ""

  const intro = isRequest
    ? `<p style="margin:0 0 18px;font-size:15px;line-height:1.55;color:#2B2B2B">Toca una respuesta sobre tu experiencia: <strong>${safeTitle}</strong>.</p>`
    : `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px;background:#F6F2EC;border-radius:16px"><tr>
          ${thumb ? `<td width="84" style="padding:10px"><img src="${thumb}" alt="" width="64" height="64" style="display:block;border:0;width:64px;height:64px;border-radius:12px"></td>` : ""}
          <td style="padding:14px;font-size:14px;line-height:1.35;font-weight:700;color:${NAVY}">${safeTitle}</td>
        </tr></table>`

  const help = whatsappLink("Hola, tengo una pregunta sobre mi experiencia con Vivabox.")

  const html = `
    <div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${escapeHtml(preheader)}</div>
    <div style="background:#FAF7F2;padding:24px 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
      <div style="max-width:520px;margin:0 auto">
        <div style="background:#FFFCF9;border-radius:20px">
          ${hero}
          <div style="padding:22px 20px 24px">
            <div style="padding:0 0 36px"><img src="${LOGO_URL}" alt="Vivabox" width="150" style="display:block;border:0;width:150px;height:auto;margin-left:-9px;font-size:18px;font-weight:700;color:#FF8406"></div>
            <h1 style="margin:0 0 12px;font-size:25px;line-height:1.22;color:${NAVY}">${escapeHtml(title)}</h1>
            ${intro}
            ${moodTable(reviewUrl)}
            <p style="margin:16px 0 0;font-size:13px;line-height:1.5;color:#5F5F5F;text-align:center">${note}</p>
          </div>
        </div>
        <p style="margin:14px 8px 0;font-size:12px;line-height:1.6;color:#5F5F5F;text-align:center">
          <a href="${reviewUrl}" style="color:#5F5F5F">Abrir la página de opinión</a><br>
          ¿Dudas? Responde este correo o <a href="${help}" style="color:#A85600">escríbenos por WhatsApp</a>.
        </p>
      </div>
    </div>
  `

  const text = [
    title,
    "",
    `Toca una respuesta sobre tu experiencia: ${experienceTitle}.`,
    "",
    ...MOODS.map((m) => `${m.label}: ${reviewUrl}?nota=${m.nota}`),
    "",
    note,
    "",
    "¿Dudas? Responde este correo o escríbenos por WhatsApp.",
  ].join("\n")

  return {
    subject,
    title,
    paragraphs: [],
    rows: [],
    cta: { label: "Abrir la página de opinión", url: reviewUrl },
    rendered: { html, text },
  }
}
