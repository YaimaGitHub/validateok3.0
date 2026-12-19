"use client"

import { useEffect, useRef } from "react"

const GLYPHS = "01アイウエオカキクケコサシスセソタチツテトナニヌネノ<>/{}[];=+$#@%"
const FONT_SIZE = 16

/** Lluvia de caracteres estilo Matrix, tenue y detrás del contenido. Se detiene con "reducir movimiento" o pestaña oculta. */
export function MatrixRain() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext("2d")
    if (!canvas || !context) return

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    let columns = 0
    let drops: number[] = []
    let frame = 0
    let lastTick = 0

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = window.innerWidth * ratio
      canvas.height = window.innerHeight * ratio
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      columns = Math.ceil(window.innerWidth / FONT_SIZE)
      drops = Array.from({ length: columns }, () => Math.random() * -50)
    }

    const readColor = () => {
      const isDark = document.documentElement.classList.contains("dark")
      return isDark ? "rgba(0, 255, 156," : "rgba(10, 110, 60,"
    }

    const draw = (time: number) => {
      frame = requestAnimationFrame(draw)
      if (time - lastTick < 60 || document.hidden) return
      lastTick = time

      const isDark = document.documentElement.classList.contains("dark")
      context.fillStyle = isDark ? "rgba(3, 10, 6, 0.12)" : "rgba(240, 247, 242, 0.14)"
      context.fillRect(0, 0, window.innerWidth, window.innerHeight)
      context.font = `${FONT_SIZE}px monospace`
      const color = readColor()

      for (let i = 0; i < columns; i++) {
        const glyph = GLYPHS[Math.floor(Math.random() * GLYPHS.length)]
        const x = i * FONT_SIZE
        const y = drops[i] * FONT_SIZE
        context.fillStyle = `${color} ${drops[i] % 7 < 1 ? 0.95 : 0.55})`
        context.fillText(glyph, x, y)
        if (y > window.innerHeight && Math.random() > 0.975) drops[i] = 0
        drops[i] += 1
      }
    }

    resize()
    window.addEventListener("resize", resize)
    if (!motion.matches) frame = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("resize", resize)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-0 h-full w-full opacity-[0.22] dark:opacity-[0.38]"
    />
  )
}
