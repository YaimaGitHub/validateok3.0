export const MANIFESTO_MESSAGE = "MÁS IMPORTANTE QUE QUIÉN SOY ES CÓMO Y PORQUÉ LO HAGO"

export const MANIFESTO_PARTS = {
  head: "MÁS IMPORTANTE QUE QUIÉN SOY ES ",
  keyOne: "CÓMO",
  mid: " Y ",
  keyTwo: "PORQUÉ",
  tail: " LO HAGO",
} as const

const GLYPHS = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#$%&@<>/\\_=+*[]{}^~"

export const randomManifestoGlyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)]

export function scrambleManifesto(progress: number) {
  const revealed = Math.floor(progress * MANIFESTO_MESSAGE.length)
  return Array.from(MANIFESTO_MESSAGE, (char, index) => {
    if (char === " ") return char
    return index < revealed ? char : randomManifestoGlyph()
  }).join("")
}

export const MANIFESTO_OPEN_EVENT = "uplink:manifesto-open"
export const MANIFESTO_SPOTLIGHT_EVENT = "uplink:manifesto-spotlight"

/** Abre el foco ampliado del logo con el manifiesto del operador. */
export function openManifestoSpotlight() {
  if (typeof window === "undefined") return
  window.dispatchEvent(new Event(MANIFESTO_OPEN_EVENT))
}

/** Avisa a la transmisión periódica para que no se solape con el foco ampliado. */
export function announceSpotlight(open: boolean) {
  if (typeof window === "undefined") return
  window.dispatchEvent(
    new CustomEvent<{ open: boolean }>(MANIFESTO_SPOTLIGHT_EVENT, { detail: { open } })
  )
}
