// Ajusta el texto del cuadrado del mensaje: la letra más grande que quepa, la
// firma al borde derecho del texto, el nombre al borde izquierdo, y todo
// centrado por la tinta (la letra trae más aire abajo que arriba).
// Portado de Raoul (web/src/components/CarteMensaje.tsx), que es lo que se
// imprime. Copia idéntica en vivabox-app (src/features/checkout/cartaCuadrada.ts).
//
// `zone` contiene un [data-texto] con: [data-para] > span (opcional), un <p>
// y [data-firma] > span + svg (opcional). Su padre es el cuadrado.

// Tamaños en parte del ancho del cuadrado.
const MAXIMO = 0.13
const MINIMO = 0.044
const PASO = 0.001
const INTERLINEA = 1.3

function palabrasDe(elemento: Element | null | undefined) {
  const nodo = elemento?.firstChild
  if (!nodo) return []
  const range = document.createRange()
  return [...(nodo.textContent ?? "").matchAll(/\S+/g)].map(m => {
    range.setStart(nodo, m.index)
    range.setEnd(nodo, m.index + m[0].length)
    return { palabra: m[0], caja: range.getBoundingClientRect() }
  })
}

// El texto de la primera (-1) o de la última (1) línea.
function linea(palabras: ReturnType<typeof palabrasDe>, borde: 1 | -1) {
  const extremo = Math.max(...palabras.map(m => m.caja.top * borde))
  return palabras.filter(m => extremo - m.caja.top * borde < 1).map(m => m.palabra).join(" ")
}

// La firma queda en una línea, junto al corazón: si es larga, se achica ella
// sola, no el mensaje. `false`: no cabe ni en el tamaño mínimo.
function ajustarFirma(texto: HTMLElement, talla: number, piso: number) {
  const firma = texto.querySelector<HTMLElement>("[data-firma]")
  const nombre = firma?.querySelector("span")
  if (!firma || !nombre) return true
  firma.style.fontSize = ""
  const corazon = firma.querySelector("svg") ? 1.23 * talla : 0 // corazón 0,93em + separación 0,3em
  const necesita = nombre.offsetWidth + corazon
  const ancho = firma.clientWidth
  if (necesita <= ancho) return true
  const reducida = Math.max(piso, talla * (ancho / necesita) * 0.98)
  firma.style.fontSize = `${reducida / talla}em`
  return (necesita * reducida) / talla <= ancho + 1
}

function colocar(zone: HTMLElement, texto: HTMLElement, talla: number) {
  const p = texto.querySelector("p")
  if (!p || !zone.clientHeight) return // sin maquetación (tests): nada que medir
  const palabras = palabrasDe(p)
  if (!palabras.length) return
  const zr = zone.getBoundingClientRect()
  const escala = zr.height / zone.offsetHeight
  const pr = p.getBoundingClientRect()
  const izquierda = Math.min(...palabras.map(m => m.caja.left))
  const derecha = Math.max(...palabras.map(m => m.caja.right))

  const para = texto.querySelector<HTMLElement>("[data-para]")
  const paraTexto = para?.querySelector("span")
  if (para && paraTexto) {
    const libre = p.clientWidth - paraTexto.getBoundingClientRect().width / escala
    const sangria = (izquierda - pr.left) / escala - talla * 0.3
    para.style.paddingLeft = `${Math.max(0, Math.min(sangria, libre))}px`
  }

  const firma = texto.querySelector<HTMLElement>("[data-firma]")
  const nombre = firma?.querySelector("span")
  const corazon = firma?.querySelector("svg")
  if (firma && nombre) {
    const anchoCorazon = corazon ? corazon.getBoundingClientRect().width / escala + talla * 0.3 : 0
    const necesita = nombre.getBoundingClientRect().width / escala + anchoCorazon
    const retiro =
      (derecha - izquierda) / escala >= necesita
        ? (pr.right - derecha) / escala
        : (p.clientWidth - necesita) / 2 - talla * 0.7 // texto más angosto que la firma
    firma.style.paddingRight = `${Math.max(0, retiro)}px`
  }

  const ctx = document.createElement("canvas").getContext?.("2d")
  if (!ctx) return
  ctx.font = `${talla}px ${getComputedStyle(texto).fontFamily}`
  const { fontBoundingBoxAscent: asc, fontBoundingBoxDescent: desc } = ctx.measureText("A")
  const base = (INTERLINEA * talla - asc - desc) / 2 + asc
  const desdeZona = (y: number) => (y - zr.top) / escala

  const palabrasPara = palabrasDe(paraTexto)
  const primero = palabrasPara.length ? para! : p
  const tintaArriba =
    desdeZona(primero.getBoundingClientRect().top) +
    base -
    ctx.measureText(linea(palabrasPara.length ? palabrasPara : palabras, -1)).actualBoundingBoxAscent

  const palabrasFirma = palabrasDe(nombre)
  const ultimo = palabrasFirma.length ? nombre! : p
  const proporcion = ultimo === p || !firma ? 1 : parseFloat(getComputedStyle(firma).fontSize) / talla
  let tintaAbajo =
    desdeZona(ultimo.getBoundingClientRect().bottom) +
    (base - INTERLINEA * talla + ctx.measureText(linea(palabrasFirma.length ? palabrasFirma : palabras, 1)).actualBoundingBoxDescent) *
      proporcion
  if (corazon) tintaAbajo = Math.max(tintaAbajo, desdeZona(corazon.getBoundingClientRect().bottom))
  texto.style.transform = `translateY(${(zone.offsetHeight - tintaAbajo - tintaArriba) / 2}px)`
}

export function ajustarCarta(zone: HTMLElement) {
  const texto = zone.querySelector<HTMLElement>("[data-texto]")
  const p = texto?.querySelector("p")
  const cuadrado = zone.parentElement?.clientWidth
  if (!texto || !p || !cuadrado) return
  texto.style.transform = ""
  const firma = texto.querySelector<HTMLElement>("[data-firma]")
  if (firma) firma.style.paddingRight = "0px"
  const para = texto.querySelector<HTMLElement>("[data-para]")
  if (para) para.style.paddingLeft = "0px"

  let talla = MAXIMO
  const desborda = () =>
    !ajustarFirma(texto, talla * cuadrado, MINIMO * cuadrado) ||
    texto.offsetHeight > zone.clientHeight + 1 ||
    p.scrollWidth > p.clientWidth + 1
  texto.style.fontSize = `${talla * cuadrado}px`
  while (talla > MINIMO && desborda()) {
    talla -= PASO
    texto.style.fontSize = `${talla * cuadrado}px`
  }
  // Nunca hay scroll: el mensaje está limitado a 200 caracteres y la letra
  // baja hasta el mínimo. Si aun así no cabe, se queda en el mínimo, centrado.
  colocar(zone, texto, talla * cuadrado)
}
