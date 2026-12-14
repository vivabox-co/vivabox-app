import { escapeHtml, getResend } from "./email"
import { FROM, REPLY_TO } from "./beneficiaryEmail"
import type { StoredMenuChoice } from "@/lib/constants/menus"

// Alerte INTERNE : le bénéficiaire a choisi ses menus après la confirmation,
// il faut les transmettre au lieu. Lève en cas d'échec : l'appelant signale.
export async function sendLateMenusEmail(p: {
  bookingId: string
  experience: string
  provider: string
  date: string
  time: string
  beneficiary: string
  isTest: boolean
  choices: StoredMenuChoice[]
}): Promise<void> {
  const subject = `${p.isTest ? "PRUEBA · " : ""}Menús elegidos: avisar a ${p.provider || p.experience} (${p.date})`
  const lines: [string, string][] = [
    ["Experiencia", p.experience],
    ["Fecha", `${p.date} · ${p.time}`],
    ["Beneficiario", p.beneficiary || "—"],
    ...p.choices.map((c, i): [string, string] => [`Persona ${i + 1}`, `Menú ${c.label}: ${c.dishes.join(" · ")}`]),
    ["Reserva", p.bookingId],
  ]

  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;max-width:520px">
      <h2 style="margin:0 0 12px;color:#18140F">${escapeHtml(subject)}</h2>
      <table cellpadding="6" style="font-size:14px;color:#1C1C1C">
        ${lines
          .map(([k, v]) => `<tr><td style="color:#6B6B6B">${escapeHtml(k)}</td><td><strong>${escapeHtml(v)}</strong></td></tr>`)
          .join("")}
      </table>
    </div>`

  const { error } = await getResend().emails.send(
    { from: FROM, to: REPLY_TO, subject, html, text: [subject, "", ...lines.map(([k, v]) => `${k}: ${v}`)].join("\n") },
    { idempotencyKey: `late-menus-${p.bookingId}` }
  )
  if (error) throw new Error(`${error.name}: ${error.message}`)
}
