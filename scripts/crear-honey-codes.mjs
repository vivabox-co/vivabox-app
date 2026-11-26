// Crée des faux codes d'activation (pièges) dans honey_codes.
// Usage : node --env-file=.env.local scripts/crear-honey-codes.mjs [cantidad]   (défaut : 25)
//
// Format : "VIVA" + 8 caractères, comme les vrais codes (voir maskCode.ts et
// CodigoInput.tsx). À ne JAMAIS imprimer sur une vraie boîte ni insérer dans
// activation_codes.
import { createClient } from "@supabase/supabase-js"
import { randomInt } from "node:crypto"

const count = Number(process.argv[2] ?? 25)
if (!Number.isInteger(count) || count < 1 || count > 200) {
  console.error("Uso: node --env-file=.env.local scripts/crear-honey-codes.mjs [cantidad 1-200]")
  process.exit(1)
}

// Alphabet sans caractères ambigus (0/O, 1/I) — à aligner sur celui des vrais
// codes si ce dernier est différent, pour que les faux restent indiscernables.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
const generate = () => "VIVA" + Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("")

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const codes = [...new Set(Array.from({ length: count }, generate))]

// Garde-fou : ne jamais prendre un code qui existe vraiment.
const { data: clashes, error: clashError } = await supabase
  .from("activation_codes").select("code_normalized").in("code_normalized", codes)
if (clashError) { console.error(clashError); process.exit(1) }
const clashSet = new Set((clashes ?? []).map((r) => r.code_normalized))
const safe = codes.filter((c) => !clashSet.has(c))

const { error } = await supabase.from("honey_codes").insert(safe.map((code_normalized) => ({ code_normalized })))
if (error) { console.error(error); process.exit(1) }

console.log(`${safe.length} faux codes insérés dans honey_codes :`)
for (const c of safe) console.log(c)
