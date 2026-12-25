"use client"

import { useEffect, useState } from "react"

const HEX_CHARS = "0123456789ABCDEF"
const INITIAL_CHUNKS = ["7F3A", "C4E1", "9B02", "E7D5", "1A6C", "B0F4", "3D9E", "5C21"]

const randomChunk = () =>
  Array.from({ length: 4 }, () => HEX_CHARS[Math.floor(Math.random() * HEX_CHARS.length)]).join("")

const pad = (value: number) => String(value).padStart(2, "0")

/** Tira de estado de terminal bajo la cabecera: señal REC, flujo hexadecimal y reloj local en vivo. */
export function HudTicker() {
  const [chunks, setChunks] = useState<string[]>(INITIAL_CHUNKS)
  const [clock, setClock] = useState("--:--:--")

  useEffect(() => {
    const tick = () => {
      const now = new Date()
      setClock(`${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`)
    }
    tick()
    const clockTimer = window.setInterval(tick, 1000)
    const hexTimer = window.setInterval(() => {
      setChunks((current) => [...current.slice(1), randomChunk()])
    }, 850)
    return () => {
      window.clearInterval(clockTimer)
      window.clearInterval(hexTimer)
    }
  }, [])

  return (
    <div className="mx-auto max-w-5xl px-4 pt-3 md:px-8" aria-hidden="true">
      <div className="hud-ticker">
        <span className="hud-ticker-rec">REC</span>
        <span className="hud-ticker-path">uplink://canal-seguro/licencias</span>
        <span className="hud-ticker-hex">0x{chunks.join(" ")}</span>
        <span className="hud-ticker-clock">{clock}</span>
      </div>
    </div>
  )
}
