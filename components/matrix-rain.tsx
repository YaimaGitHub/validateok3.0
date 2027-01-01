"use client"

import { useEffect, useRef } from "react"

const GLYPHS = "01アイウエオカキクケコサシスセソタチツテトナニヌネノ<>/{}[];=+$#@%"
const FONT_SIZE = 16
const TRAIL_CELLS = 22

interface Column {
  y: number
  speed: number
  depth: number
  wobble: number
  glyphs: string[]
}

const randomGlyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)]

function createColumn(height: number): Column {
  return {
    y: -Math.random() * (height / FONT_SIZE + TRAIL_CELLS),
    speed: 3.5 + Math.random() * 6.5,
    depth: Math.random(),
    wobble: Math.random() * Math.PI * 2,
    glyphs: Array.from({ length: TRAIL_CELLS }, randomGlyph),
  }
}

/**
 * Lluvia de caracteres estilo Matrix con movimiento continuo por tiempo real, estelas suaves
 * dibujadas de forma explícita y glifos que cambian con calma. Se detiene con "reducir movimiento"
 * o con la pestaña oculta.
 */
export function MatrixRain() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    let columns: Column[] = []
    let width = 0
    let height = 0
    let frame = 0
    let last = 0
    let elapsed = 0
    let glyphClock = 0

    const palette = () =>
      document.documentElement.classList.contains("dark")
        ? { base: "0, 255, 156", head: "214, 255, 236", accent: "0, 229, 255" }
        : { base: "10, 110, 60", head: "12, 72, 44", accent: "0, 112, 140" }

    const draw = (dt: number, clock: number) => {
      const { base, head, accent } = palette()
      ctx.clearRect(0, 0, width, height)
      ctx.font = `${FONT_SIZE}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`
      ctx.textBaseline = "top"

      const span = height / FONT_SIZE + TRAIL_CELLS
      glyphClock += dt
      const mutateGlyphs = glyphClock > 0.24
      if (mutateGlyphs) glyphClock = 0

      for (let i = 0; i < columns.length; i++) {
        const column = columns[i]

        if (dt > 0) {
          const drift = 0.86 + 0.14 * Math.sin(clock * 0.42 + column.wobble)
          column.y += column.speed * drift * dt
          if (column.y > span) {
            column.y = -Math.random() * TRAIL_CELLS
            column.speed = 3.5 + Math.random() * 6.5
            column.depth = Math.random()
          }
          if (mutateGlyphs && Math.random() < 0.34) {
            column.glyphs[Math.floor(Math.random() * column.glyphs.length)] = randomGlyph()
          }
        }

        const x = i * FONT_SIZE
        const headY = column.y * FONT_SIZE
        const trail = 9 + Math.floor(column.depth * 13)
        const maxAlpha = 0.2 + column.depth * 0.36
        const shimmer = 0.88 + 0.12 * Math.sin(clock * 0.6 + column.wobble)
        const len = column.glyphs.length
        const baseIndex = Math.floor(column.y) + len * 4

        for (let t = trail; t >= 0; t--) {
          const y = headY - t * FONT_SIZE
          if (y < -FONT_SIZE || y > height) continue
          const glyph = column.glyphs[(((baseIndex - t) % len) + len) % len]

          if (t === 0) {
            ctx.shadowColor = `rgba(${head}, 0.7)`
            ctx.shadowBlur = 8
            ctx.fillStyle = `rgba(${head}, ${(0.68 + column.depth * 0.24) * shimmer})`
            ctx.fillText(glyph, x, y)
            ctx.shadowBlur = 0
          } else {
            const fade = Math.pow(1 - t / (trail + 1), 2.1)
            const tinted = column.depth > 0.8 && t % 5 === 2
            ctx.fillStyle = `rgba(${tinted ? accent : base}, ${maxAlpha * fade})`
            ctx.fillText(glyph, x, y)
          }
        }
      }
    }

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = width * ratio
      canvas.height = height * ratio
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      columns = Array.from({ length: Math.ceil(width / FONT_SIZE) + 1 }, () => createColumn(height))
      draw(0, elapsed)
    }

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop)
      if (document.hidden) {
        last = now
        return
      }
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      elapsed += dt
      draw(dt, elapsed)
    }

    const applyMotion = () => {
      cancelAnimationFrame(frame)
      if (motion.matches) {
        frame = 0
        draw(0, elapsed)
      } else {
        last = performance.now()
        frame = requestAnimationFrame(loop)
      }
    }

    const onVisibility = () => {
      last = performance.now()
    }

    resize()
    applyMotion()
    window.addEventListener("resize", resize)
    document.addEventListener("visibilitychange", onVisibility)
    motion.addEventListener("change", applyMotion)

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("resize", resize)
      document.removeEventListener("visibilitychange", onVisibility)
      motion.removeEventListener("change", applyMotion)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-0 h-full w-full opacity-10 dark:opacity-[0.18]"
    />
  )
}
