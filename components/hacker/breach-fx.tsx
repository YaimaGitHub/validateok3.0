"use client"

import { useEffect, useState } from "react"
import { BREACH_EVENT, type BreachDetail, type BreachTone } from "@/lib/hacker-fx"

const BURST_MS = 1100

interface Burst {
  id: number
  label: string
  tone: BreachTone
}

/** Destello de pantalla completa que confirma una licencia forjada, una clave válida o un acceso denegado. */
export function BreachFx() {
  const [burst, setBurst] = useState<Burst | null>(null)

  useEffect(() => {
    const onBreach = (event: Event) => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
      const detail = (event as CustomEvent<BreachDetail>).detail ?? {}
      setBurst({
        id: Date.now(),
        label: detail.label ?? "ACCESO CONCEDIDO",
        tone: detail.tone ?? "granted",
      })
    }
    window.addEventListener(BREACH_EVENT, onBreach)
    return () => window.removeEventListener(BREACH_EVENT, onBreach)
  }, [])

  useEffect(() => {
    if (!burst) return
    const timer = window.setTimeout(() => setBurst(null), BURST_MS)
    return () => window.clearTimeout(timer)
  }, [burst])

  if (!burst) return null

  return (
    <div key={burst.id} className="breach-fx" data-tone={burst.tone} aria-hidden="true">
      <span className="breach-flash" />
      <span className="breach-edge" />
      <span className="breach-bar breach-bar-a" />
      <span className="breach-bar breach-bar-b" />
      <span className="breach-bar breach-bar-c" />
      <p className="breach-label">{burst.label}</p>
    </div>
  )
}
