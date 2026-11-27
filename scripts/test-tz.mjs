// Lance toute la suite vitest sous plusieurs fuseaux horaires. Une date de
// réservation ne doit jamais bouger selon le fuseau du serveur : UTC (Vercel),
// America/Bogota (poste de dev) et Asia/Tokyo (à l'est de UTC) couvrent les
// deux sens du décalage. Usage : npm run test:tz
import { spawnSync } from "node:child_process"

const ZONES = ["UTC", "America/Bogota", "Asia/Tokyo"]
let failed = false

for (const tz of ZONES) {
  console.log(`\n=== TZ=${tz} ===`)
  const result = spawnSync("npx", ["vitest", "run"], {
    stdio: "inherit",
    shell: true,
    env: { ...process.env, TZ: tz },
  })
  if (result.status !== 0) failed = true
}

process.exit(failed ? 1 : 0)
