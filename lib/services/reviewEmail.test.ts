import { existsSync } from "node:fs"
import { describe, expect, it } from "vitest"
import emailPhotos from "@/lib/data/emailPhotos.json"
import { parseReviewNota } from "@/lib/utils/reviewNota"
import { renderHtml, renderText } from "./beneficiaryEmail"
import { buildReviewEmail, emailPhotoUrl, emailThumbUrl } from "./reviewEmail"

const URL_ = "https://app.vivabox.com.co/opinion/abc.def"
const [IMAGE, COPY] = Object.entries(emailPhotos)[0]
const base = { firstName: "Ana", experienceTitle: "Spa <doble>", reviewUrl: URL_ }

describe("buildReviewEmail", () => {
  it.each(["request", "reminder"] as const)("%s : trois réponses en un toucher, sans « Ayer »", (kind) => {
    const content = buildReviewEmail({ ...base, kind })
    const html = renderHtml("Hola Ana,", content)
    const text = renderText("Hola Ana,", content)
    for (const nota of [5, 3, 1]) {
      expect(html).toContain(`href="${URL_}?nota=${nota}"`)
      expect(text).toContain(`${URL_}?nota=${nota}`)
    }
    expect(`${content.subject}${html}${text}`).not.toMatch(/ayer/i)
    expect(html).toContain("Spa &lt;doble&gt;")
    expect(html).not.toContain("Spa <doble>")
  })

  it("met la photo quand une copie JPG existe, et s'en passe sinon", () => {
    const withPhoto = buildReviewEmail({ ...base, kind: "request", image: IMAGE })
    expect(withPhoto.rendered?.html).toContain(COPY)
    const without = buildReviewEmail({ ...base, kind: "request", image: "/images/placeholder.jpg" })
    expect(without.rendered?.html).not.toContain("/image/email/fotos/")
    expect(emailPhotoUrl(undefined)).toBeNull()
    const reminder = buildReviewEmail({ ...base, kind: "reminder", image: IMAGE })
    expect(reminder.rendered?.html).toContain(emailThumbUrl(IMAGE))
    for (const copy of Object.values(emailPhotos)) {
      expect(existsSync(`public${copy}`)).toBe(true)
      expect(existsSync(`public${copy.replace(".jpg", "-carre.jpg")}`)).toBe(true)
    }
  })

  it("reste correct sans prénom", () => {
    const content = buildReviewEmail({ ...base, firstName: "", kind: "request" })
    expect(content.subject).toBe('¿Cómo te fue en "Spa <doble>"?')
    expect(content.title).toBe("¿Cómo te fue?")
  })

  it("ne change pas le gabarit des autres emails", () => {
    const html = renderHtml("Hola,", { subject: "s", title: "Título", paragraphs: ["Texto"], rows: [], cta: null })
    expect(html).toContain("Título")
    expect(html).toContain("¿Dudas?")
  })
})

describe("parseReviewNota", () => {
  it("n'accepte que les trois réponses des pastilles", () => {
    expect(parseReviewNota("?nota=5")).toBe(5)
    expect(parseReviewNota("?nota=1")).toBe(1)
    for (const bad of ["", "?nota=4", "?nota=05", "?nota=abc", "?nota="]) expect(parseReviewNota(bad)).toBeUndefined()
  })
})
