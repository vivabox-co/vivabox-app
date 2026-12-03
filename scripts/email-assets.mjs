// Images de l'email « ¿Cómo te fue? » (voir lib/services/reviewEmail.ts) :
// - les 3 pastilles en PNG (Gmail supprime le SVG) ;
// - une copie JPG recadrée de la photo principale de chaque expérience publiée
//   (certains logiciels mail n'affichent pas le WebP), plus la liste de ces
//   copies dans lib/data/emailPhotos.json.
// À relancer quand une expérience est ajoutée ou change de photo principale :
//   node scripts/email-assets.mjs
// Une expérience sans copie reçoit simplement l'email sans photo.
// `sharp` vient avec Next (dépendance indirecte).
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { Heart, Smile, Frown } from "lucide-react"
import sharp from "sharp"

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..")
const publicDir = path.join(root, "public")
const outDir = path.join(publicDir, "image", "email")
fs.mkdirSync(path.join(outDir, "fotos"), { recursive: true })

// Mêmes couleurs et icônes que la fenêtre d'avis (components/review/ReviewFlow).
const PASTILLES = [
  [5, Heart, "#22C55E"],
  [3, Smile, "#F59E0B"],
  [1, Frown, "#EF4444"],
]
for (const [nota, Icon, color] of PASTILLES) {
  const icon = renderToStaticMarkup(createElement(Icon, { size: 72, color: "#ffffff", strokeWidth: 2 }))
  const circle = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="138" height="138"><circle cx="69" cy="69" r="69" fill="${color}"/></svg>`
  )
  await sharp(circle)
    .composite([{ input: Buffer.from(icon), left: 33, top: 33 }])
    .png()
    .toFile(path.join(outDir, `nota-${nota}.png`))
}

// Catalogue publié, tel que le cron le lit (Supabase, via la route publique).
const catalogUrl = process.env.CATALOG_URL || "https://app.vivabox.com.co/api/experiencias"
const response = await fetch(catalogUrl)
if (!response.ok) throw new Error(`catalogue: HTTP ${response.status}`)
const { data } = await response.json()
if (!Array.isArray(data) || data.length === 0) throw new Error("catalogue: liste vide")

const photos = {}
const missing = []
for (const { image = "" } of data) {
  if (!image.startsWith("/image/")) continue
  const file = path.join(publicDir, image)
  if (!fs.existsSync(file)) {
    missing.push(image)
    continue
  }
  const name = path.basename(image, path.extname(image))
  const target = `/image/email/fotos/${name}.jpg`
  await sharp(file).resize(1040, 560, { fit: "cover" }).jpeg({ quality: 70, mozjpeg: true }).toFile(path.join(publicDir, target))
  // Vignette carrée de la relance : Gmail et Outlook ignorent object-fit.
  await sharp(file).resize(160, 160, { fit: "cover" }).jpeg({ quality: 70, mozjpeg: true }).toFile(path.join(publicDir, `/image/email/fotos/${name}-carre.jpg`))
  photos[image] = target
}

const sorted = Object.fromEntries(Object.entries(photos).sort(([a], [b]) => a.localeCompare(b)))
fs.writeFileSync(path.join(root, "lib", "data", "emailPhotos.json"), JSON.stringify(sorted, null, 2) + "\n")

const bytes = fs.readdirSync(path.join(outDir, "fotos")).reduce((n, f) => n + fs.statSync(path.join(outDir, "fotos", f)).size, 0)
console.log(`${Object.keys(photos).length} photos (${Math.round(bytes / 1024)} Ko), ${missing.length} introuvables`)
if (missing.length) console.log(missing.join("\n"))
