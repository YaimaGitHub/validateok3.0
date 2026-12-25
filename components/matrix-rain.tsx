"use client"

import { useEffect, useRef } from "react"

const GLYPHS = "01アイウエオカキクケコサシスセソタチツテトナニヌネノ<>/{}[];=+$#@%"
const FONT_SIZE = 18
const TICK_MS = 84

interface Column {
  y: number
  speed: number
  depth: number
  burst: number
}

function createColumn(): Column {
  return {
    y: Math.random() * -40,
    speed: 0.22 + Math.random() * 0.6,
    depth: Math.random(),
    burst: 0,
  }
}

const randomGlyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)]

/**
 * Lluvia de caracteres estilo Matrix con columnas de distinta profundidad, cabezas brillantes
 * y ráfagas ocasionales. Se detiene con "reducir movimiento" o con la pestaña oculta.
 */
export function MatrixRain() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext("2d")
    if (!canvas || !context) return

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    let columns: Column[] = []
    let width = 0
    let height = 0
    let frame = 0
    let lastTick = 0

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = width * ratio
      canvas.height = height * ratio
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      context.clearRect(0, 0, width, height)
      columns = Array.from({ length: Math.ceil(width / FONT_SIZE) }, createColumn)
    }

    const palette = () => {
      const dark = document.documentElement.classList.contains("dark")
      return dark
        ? { fade: "rgba(3, 10, 6, 0.12)", base: "0, 255, 156", alt: "0, 229, 255", hot: "255, 46, 77", head: "214, 255, 236" }
        : { fade: "rgba(238, 246, 240, 0.14)", base: "10, 110, 60", alt: "0, 112, 140", hot: "190, 20, 48", head: "12, 72, 44" }
    }

    const draw = (time: number) => {
      frame = requestAnimationFrame(draw)
      if (time - lastTick < TICK_MS || document.hidden) return
      lastTick = time

      const { fade, base, alt, hot, head } = palette()
      context.fillStyle = fade
      context.fillRect(0, 0, width, height)
      context.font = `${FONT_SIZE}px monospace`
      context.textBaseline = "top"

      for (let i = 0; i < columns.length; i++) {
        const column = columns[i]
        const x = i * FONT_SIZE

        column.y += column.speed
        if (column.burst > 0) {
          column.y += 1
          column.burst -= 1
        }

        const y = column.y * FONT_SIZE

        // Estela inmediata encima de la cabeza: refuerza la cola que deja el desvanecido.
        if (column.y > 1) {
          context.fillStyle = `rgba(${base}, ${0.04 + column.depth * 0.08})`
          context.fillText(randomGlyph(), x, y - FONT_SIZE)
        }

        if (column.burst > 0) {
          context.fillStyle = `rgba(${hot}, 0.45)`
        } else if (column.depth > 0.86 && Math.random() > 0.5) {
          context.fillStyle = `rgba(${alt}, 0.5)`
        } else if (Math.random() > 0.12) {
          context.fillStyle = `rgba(${head}, ${0.26 + column.depth * 0.34})`
        } else {
          context.fillStyle = `rgba(${base}, ${0.2 + column.depth * 0.24})`
        }
        context.fillText(randomGlyph(), x, y)

        if (Math.random() > 0.9975) column.burst = 3 + Math.floor(Math.random() * 4)

        if (y > height && Math.random() > 0.985) {
          columns[i] = createColumn()
          columns[i].y = Math.random() * -18
        }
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
      className="pointer-events-none fixed inset-0 -z-0 h-full w-full opacity-10 dark:opacity-[0.18]"
    />
  )
}
