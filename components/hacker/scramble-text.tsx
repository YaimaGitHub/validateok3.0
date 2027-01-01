"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"

const GLYPHS = "ABCDEF0123456789#$%&@<>/\\_=+*[]{}^~"
const FRAME_MS = 64

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect

interface ScrambleTextProps {
  text: string
  className?: string
  durationMs?: number
}

function noiseFor(text: string) {
  let out = ""
  for (let i = 0; i < text.length; i++) out += GLYPHS[Math.floor(Math.random() * GLYPHS.length)]
  return out
}

function mix(text: string, noise: string, revealed: number) {
  let out = ""
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    out += char === " " || char === "\n" || char === "\t" || i < revealed ? char : noise[i]
  }
  return out
}

/**
 * Revela un texto como si se descifrara: los glifos aleatorios se resuelven de izquierda a derecha
 * con una curva de salida suave. El texto real queda siempre disponible para lectores de pantalla
 * y sin animación con "reducir movimiento".
 */
export function ScrambleText({ text, className, durationMs = 720 }: ScrambleTextProps) {
  const [display, setDisplay] = useState(text)
  const [scrambling, setScrambling] = useState(false)
  const frameRef = useRef(0)

  useIsomorphicLayoutEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDisplay(text)
      setScrambling(false)
      return
    }

    const startedAt = performance.now()
    let lastFrame = 0
    setDisplay(mix(text, noiseFor(text), 0))
    setScrambling(true)

    const run = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / durationMs)
      if (progress >= 1) {
        setDisplay(text)
        setScrambling(false)
        return
      }
      if (now - lastFrame >= FRAME_MS) {
        lastFrame = now
        const eased = 1 - Math.pow(1 - progress, 3)
        setDisplay(mix(text, noiseFor(text), Math.floor(eased * text.length)))
      }
      frameRef.current = requestAnimationFrame(run)
    }

    frameRef.current = requestAnimationFrame(run)
    return () => cancelAnimationFrame(frameRef.current)
  }, [text, durationMs])

  return (
    <span className={className} data-scrambling={scrambling ? "true" : undefined}>
      <span aria-hidden="true">{display}</span>
      <span className="sr-only">{text}</span>
    </span>
  )
}
