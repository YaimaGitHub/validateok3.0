"use client"

import { useEffect, useRef } from "react"

interface Node {
  x: number
  y: number
  vx: number
  vy: number
  flash: number
  phase: number
}

interface Packet {
  from: number
  to: number
  t: number
  speed: number
  hostile: boolean
}

const LINK_DISTANCE = 150
const LOG_VERBS = ["bypass", "inject", "decrypt", "handshake", "scan", "exfil", "spoof", "pivot", "brute", "rootkit"]
const LOG_TARGETS = ["fw-edge-02", "uplink-pos", "bd_pos", "lic_info", "vpn-gw", "auth.svc", "node-7f", "kernel"]
const LOG_STATES = ["OK", "OK", "OK", "OK", "WARN", "DENIED", "ROOT"]

const pick = <T,>(items: T[]) => items[Math.floor(Math.random() * items.length)]
const hex = (digits: number) =>
  Array.from({ length: digits }, () => Math.floor(Math.random() * 16).toString(16)).join("")

function makeLogLine(): string {
  const ip = `${10 + Math.floor(Math.random() * 200)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`
  return `[${pick(LOG_STATES).padEnd(6)}] ${pick(LOG_VERBS)} ${pick(LOG_TARGETS)} ${ip} 0x${hex(6)}`
}

/**
 * Fondo de la pantalla de acceso: red de nodos con paquetes y estela suave, anillos HUD con radar,
 * registro de terminal y volcado hexadecimal. Una sola capa canvas; se detiene con "reducir movimiento"
 * o con la pestaña oculta.
 */
export function EliteBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    let width = 0
    let height = 0
    let nodes: Node[] = []
    let packets: Packet[] = []
    let logs: string[] = []
    let hexRows: string[] = []
    let frame = 0
    let last = 0
    let spawnTimer = 0
    let logTimer = 0
    let angle = 0
    let clock = 0

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = width * ratio
      canvas.height = height * ratio
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)

      const count = Math.min(40, Math.max(14, Math.round((width * height) / 38000)))
      nodes = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.12,
        vy: (Math.random() - 0.5) * 0.12,
        flash: 0,
        phase: Math.random() * Math.PI * 2,
      }))
      packets = []
      logs = Array.from({ length: 14 }, makeLogLine)
      hexRows = Array.from({ length: 14 }, () => Array.from({ length: 6 }, () => hex(4)).join(" "))
    }

    const palette = () => {
      const dark = document.documentElement.classList.contains("dark")
      return dark
        ? { rgb: "0,255,156", alt: "0,229,255", hot: "255,86,110", fade: "rgba(3,10,6,0.62)" }
        : { rgb: "8,120,70", alt: "0,120,150", hot: "190,40,64", fade: "rgba(240,247,242,0.62)" }
    }

    const drawRings = (cx: number, cy: number, rgb: string, hot: string) => {
      const base = Math.min(width, height) * 0.46
      const pulse = 0.5 + 0.5 * Math.sin(clock * 0.0016)
      ctx.save()
      ctx.translate(cx, cy)

      ctx.strokeStyle = `rgba(${rgb},0.1)`
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(0, 0, base, 0, Math.PI * 2)
      ctx.stroke()

      // Anillo exterior con marcas
      ctx.save()
      ctx.rotate(angle * 0.22)
      for (let i = 0; i < 120; i++) {
        const a = (i / 120) * Math.PI * 2
        const len = i % 10 === 0 ? 11 : 4
        ctx.strokeStyle = `rgba(${rgb},${i % 10 === 0 ? 0.26 : 0.11})`
        ctx.beginPath()
        ctx.moveTo(Math.cos(a) * (base - len), Math.sin(a) * (base - len))
        ctx.lineTo(Math.cos(a) * base, Math.sin(a) * base)
        ctx.stroke()
      }
      ctx.restore()

      // Anillo discontinuo en sentido contrario
      ctx.save()
      ctx.rotate(-angle * 0.34)
      ctx.setLineDash([18, 10, 4, 10])
      ctx.strokeStyle = `rgba(${rgb},0.14)`
      ctx.beginPath()
      ctx.arc(0, 0, base * 0.82, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()

      // Arco de peligro con latido lento
      ctx.save()
      ctx.rotate(angle * 0.5)
      ctx.setLineDash([])
      ctx.lineWidth = 1.5
      ctx.strokeStyle = `rgba(${hot},${0.16 + pulse * 0.12})`
      ctx.shadowColor = `rgba(${hot},0.35)`
      ctx.shadowBlur = 4
      ctx.beginPath()
      ctx.arc(0, 0, base * 0.67, 0, Math.PI / 5)
      ctx.stroke()
      ctx.restore()

      // Barrido de radar
      if (typeof ctx.createConicGradient === "function") {
        ctx.save()
        ctx.rotate(angle * 1.1)
        const sweep = ctx.createConicGradient(0, 0, 0)
        sweep.addColorStop(0, `rgba(${rgb},0.09)`)
        sweep.addColorStop(0.16, `rgba(${rgb},0)`)
        sweep.addColorStop(1, `rgba(${rgb},0)`)
        ctx.fillStyle = sweep
        ctx.beginPath()
        ctx.arc(0, 0, base * 0.8, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }

      ctx.restore()
    }

    const drawNetwork = (rgb: string, alt: string, hot: string, step: number, time: number) => {
      for (const node of nodes) {
        const sway = 0.8 + 0.2 * Math.sin(time * 0.0004 + node.phase)
        node.x += node.vx * step * sway
        node.y += node.vy * step * sway
        if (node.x < 0 || node.x > width) node.vx *= -1
        if (node.y < 0 || node.y > height) node.vy *= -1
        node.flash *= Math.exp(-0.045 * step)
        if (node.flash < 0.01) node.flash = 0
      }

      ctx.lineWidth = 1
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx = nodes[i].x - nodes[j].x
          const dy = nodes[i].y - nodes[j].y
          const distance = Math.hypot(dx, dy)
          if (distance > LINK_DISTANCE) continue
          const strength = 1 - distance / LINK_DISTANCE
          ctx.strokeStyle = `rgba(${rgb},${strength * strength * 0.16})`
          ctx.beginPath()
          ctx.moveTo(nodes[i].x, nodes[i].y)
          ctx.lineTo(nodes[j].x, nodes[j].y)
          ctx.stroke()
        }
      }

      for (const node of nodes) {
        ctx.fillStyle =
          node.flash > 0
            ? `rgba(${hot},${0.16 + node.flash * 0.32})`
            : `rgba(${rgb},0.38)`
        ctx.beginPath()
        ctx.arc(node.x, node.y, 1.3 + node.flash * 2, 0, Math.PI * 2)
        ctx.fill()
      }

      // Paquetes viajando por la red con una estela corta y suave
      packets = packets.filter((packet) => packet.t < 1)
      for (const packet of packets) {
        packet.t += packet.speed * step
        const a = nodes[packet.from]
        const b = nodes[packet.to]
        if (!a || !b) continue
        const t = Math.min(1, packet.t)
        const x = a.x + (b.x - a.x) * t
        const y = a.y + (b.y - a.y) * t
        const prevT = Math.max(0, t - 0.16)
        const px = a.x + (b.x - a.x) * prevT
        const py = a.y + (b.y - a.y) * prevT
        const color = packet.hostile ? hot : alt

        if (t > 0.01) {
          const trail = ctx.createLinearGradient(px, py, x, y)
          trail.addColorStop(0, `rgba(${color},0)`)
          trail.addColorStop(1, `rgba(${color},0.34)`)
          ctx.strokeStyle = trail
          ctx.lineWidth = 1.4
          ctx.beginPath()
          ctx.moveTo(px, py)
          ctx.lineTo(x, y)
          ctx.stroke()
        }

        ctx.shadowColor = `rgba(${color},0.8)`
        ctx.shadowBlur = 5
        ctx.fillStyle = `rgba(${color},0.8)`
        ctx.beginPath()
        ctx.arc(x, y, 1.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.shadowBlur = 0

        if (packet.t >= 1) b.flash = Math.min(1, b.flash + 0.7)
      }
    }

    const spawnPacket = () => {
      if (nodes.length === 0) return
      const from = Math.floor(Math.random() * nodes.length)
      const candidates = nodes
        .map((node, index) => ({
          index,
          distance: Math.hypot(node.x - nodes[from].x, node.y - nodes[from].y),
        }))
        .filter((item) => item.index !== from && item.distance < LINK_DISTANCE)
      if (candidates.length === 0) return
      packets.push({
        from,
        to: pick(candidates).index,
        t: 0,
        speed: 0.004 + Math.random() * 0.004,
        hostile: Math.random() < 0.12,
      })
    }

    const drawTerminals = (rgb: string, hot: string) => {
      if (width < 900) return
      ctx.font = "11px ui-monospace, monospace"
      ctx.textBaseline = "top"
      const lineHeight = 16
      const top = height - logs.length * lineHeight - 24

      logs.forEach((line, index) => {
        const age = index / logs.length
        const denied = line.includes("DENIED") || line.includes("WARN")
        const alpha = 0.05 + age * age * 0.28
        ctx.fillStyle = denied ? `rgba(${hot},${alpha})` : `rgba(${rgb},${alpha})`
        ctx.fillText(line, 24, top + index * lineHeight)
      })

      ctx.textAlign = "right"
      hexRows.forEach((row, index) => {
        const alpha = 0.05 + Math.pow(index / hexRows.length, 2) * 0.2
        ctx.fillStyle = `rgba(${rgb},${alpha})`
        ctx.fillText(`${(index * 16).toString(16).padStart(4, "0")}  ${row}`, width - 24, 24 + index * lineHeight)
      })
      ctx.textAlign = "left"
    }

    const render = (step: number, time: number) => {
      const { rgb, alt, hot, fade } = palette()

      ctx.clearRect(0, 0, width, height)
      drawRings(width / 2, height / 2, rgb, hot)
      drawNetwork(rgb, alt, hot, step, time)
      drawTerminals(rgb, hot)

      // Viñeta suave para dar protagonismo a la tarjeta central
      const vignette = ctx.createRadialGradient(
        width / 2,
        height / 2,
        Math.min(width, height) * 0.28,
        width / 2,
        height / 2,
        Math.max(width, height) * 0.75
      )
      vignette.addColorStop(0, "rgba(0,0,0,0)")
      vignette.addColorStop(1, fade)
      ctx.fillStyle = vignette
      ctx.fillRect(0, 0, width, height)
    }

    const loop = (time: number) => {
      frame = requestAnimationFrame(loop)
      if (document.hidden) {
        last = time
        return
      }
      const step = Math.min(3, (time - last) / 16.7 || 1)
      const delta = time - (last || time)
      last = time
      clock = time
      angle += 0.0013 * step
      spawnTimer += delta
      logTimer += delta
      if (spawnTimer > 1500) {
        spawnTimer = 0
        spawnPacket()
      }
      if (logTimer > 2200) {
        logTimer = 0
        logs = [...logs.slice(1), makeLogLine()]
        hexRows = [...hexRows.slice(1), Array.from({ length: 6 }, () => hex(4)).join(" ")]
      }
      render(step, time)
    }

    const applyMotion = () => {
      cancelAnimationFrame(frame)
      if (motion.matches) {
        frame = 0
        clock = 0
        render(1, 0)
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
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full"
    />
  )
}
