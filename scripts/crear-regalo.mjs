// Crée un lien cadeau court (app.vivabox.com.co/r/<id>) pour un code existant.
// Usage : node --env-file=.env.local scripts/crear-regalo.mjs <CODE> "<Destinataire>" "<Acheteur>" [cantidad]
import { createClient } from "@supabase/supabase-js"
import { randomInt } from "node:crypto"

const [codeArg, recipient, sender, qtyArg] = process.argv.slice(2)
if (!codeArg || !recipient || !sender) {
  console.error('Uso: node --env-file=.env.local scripts/crear-regalo.mjs <CODE> "<Destinatario>" "<Comprador>" [cantidad]')
  process.exit(1)
}

const code = codeArg.toUpperCase().replace(/[^A-Z0-9]/g, "")
const quantity = qtyArg ? Number(qtyArg) : 1
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"
const id = Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("")
const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://app.vivabox.com.co").replace(/\/$/, "")

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const { data: existing, error: lookupError } = await supabase
  .from("activation_codes").select("status").eq("code_normalized", code).maybeSingle()
if (lookupError) { console.error(lookupError); process.exit(1) }
if (!existing) { console.error(`Código ${code} no existe.`); process.exit(1) }
if (existing.status !== "unused") console.warn(`Aviso: el código está en estado "${existing.status}".`)

const { error } = await supabase.from("regalos").insert({
  id, code_normalized: code, recipient_name: recipient.trim(), sender_name: sender.trim(), quantity,
})
if (error) { console.error(error); process.exit(1) }

console.log(`${appUrl}/r/${id}`)
