"use client"

import { X } from "lucide-react"
import { useEffect, useState, useSyncExternalStore } from "react"
import { setManifestoDisabled, useManifestoDisabled } from "@/lib/manifesto-preference"
import {
  MANIFESTO_MESSAGE as MESSAGE,
  MANIFESTO_PARTS,
  MANIFESTO_SPOTLIGHT_EVENT,
  scrambleManifesto,
} from "@/lib/manifesto"

const FIRST_DELAY_MS = 1400
const DECODE_MS = 1400
const HOLD_MS = 5200
const LEAVE_MS = 500
const INTERVAL_MS = 11000
const FRAME_MS = 36

type Phase = "idle" | "decoding" | "live" | "leaving"

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)")
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

const getReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches
const getReducedMotionOnServer = () => false

/**
 * Emite cada pocos segundos el manifiesto del operador como una transmisión de terminal:
 * los glifos se descifran, la señal se mantiene y se desvanece con un glitch.
 * El botón "No mostrar más" del panel lo desactiva de forma permanente en este navegador.
 * Mientras el foco ampliado del logo está abierto la transmisión se pausa para no duplicarse.
 */
export function ManifestoBroadcast() {
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotion,
    getReducedMotionOnServer
  )
  const disabled = useManifestoDisabled()
  const [phase, setPhase] = useState<Phase>("idle")
  const [text, setText] = useState("")
  const [spotlightOpen, setSpotlightOpen] = useState(false)

  useEffect(() => {
    const onSpotlight = (event: Event) => {
      setSpotlightOpen(Boolean((event as CustomEvent<{ open?: boolean }>).detail?.open))
    }
    window.addEventListener(MANIFESTO_SPOTLIGHT_EVENT, onSpotlight)
    return () => window.removeEventListener(MANIFESTO_SPOTLIGHT_EVENT, onSpotlight)
  }, [])

  useEffect(() => {
    if (reducedMotion || disabled || spotlightOpen) {
      setPhase("idle")
      setText("")
      return
    }

    let decodeTimer = 0
    let leaveTimer = 0
    let settleTimer = 0
    let cycleTimer = 0

    const emit = () => {
      window.clearTimeout(leaveTimer)
      window.clearTimeout(settleTimer)
      window.clearInterval(decodeTimer)

      setPhase("decoding")
      const startedAt = performance.now()
      decodeTimer = window.setInterval(() => {
        const progress = Math.min(1, (performance.now() - startedAt) / DECODE_MS)
        if (progress >= 1) {
          window.clearInterval(decodeTimer)
          setText(MESSAGE)
          setPhase("live")
          return
        }
        setText(scrambleManifesto(progress))
      }, FRAME_MS)

      leaveTimer = window.setTimeout(() => setPhase("leaving"), DECODE_MS + HOLD_MS)
      settleTimer = window.setTimeout(() => {
        setPhase("idle")
        setText("")
      }, DECODE_MS + HOLD_MS + LEAVE_MS)

      cycleTimer = window.setTimeout(emit, INTERVAL_MS)
    }

    setPhase("idle")
    setText("")
    cycleTimer = window.setTimeout(emit, FIRST_DELAY_MS)

    return () => {
      window.clearTimeout(cycleTimer)
      window.clearTimeout(leaveTimer)
      window.clearTimeout(settleTimer)
      window.clearInterval(decodeTimer)
    }
  }, [reducedMotion, disabled, spotlightOpen])

  if (disabled) return null

  const visible = reducedMotion || phase !== "idle"
  const settled = reducedMotion || phase === "live"
  const dataPhase = reducedMotion ? "live" : phase

  return (
    <div
      data-phase={dataPhase}
      className="manifesto-broadcast pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 sm:bottom-6 sm:pr-48 xl:pr-4"
    >
      <span role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {visible ? MESSAGE : ""}
      </span>
      <div className="manifesto-card">
        <span className="manifesto-beam" aria-hidden="true" />
        <div className="manifesto-meta" aria-hidden="true">
          <span className="manifesto-rec" />
          <span className="manifesto-channel">Señal entrante // frecuencia 0x1F</span>
          <span className="manifesto-code">TX-0x1F</span>
          <span className="manifesto-bars">
            <i />
            <i />
            <i />
            <i />
            <i />
          </span>
        </div>
        <p className="manifesto-text" aria-hidden="true">
          <span className="manifesto-prompt">&gt;</span>
          {settled ? (
            <span className="manifesto-copy">
              {MANIFESTO_PARTS.head}
              <span className="manifesto-accent">{MANIFESTO_PARTS.keyOne}</span>
              {MANIFESTO_PARTS.mid}
              <span className="manifesto-accent">{MANIFESTO_PARTS.keyTwo}</span>
              {MANIFESTO_PARTS.tail}
            </span>
          ) : (
            <span className="manifesto-copy">{text}</span>
          )}
          <span className="manifesto-cursor" />
        </p>
        <div className="manifesto-actions">
          <button
            type="button"
            onClick={() => setManifestoDisabled(true)}
            title="Desactivar este mensaje para siempre en este navegador"
            className="manifesto-dismiss"
          >
            <X aria-hidden="true" className="size-3" />
            No mostrar más
          </button>
        </div>
        <span className="manifesto-progress" aria-hidden="true" />
      </div>
    </div>
  )
}
