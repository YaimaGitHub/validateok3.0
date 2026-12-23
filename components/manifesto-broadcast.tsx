"use client"

import { X } from "lucide-react"
import { useEffect, useState, useSyncExternalStore } from "react"

const MESSAGE = "MÁS IMPORTANTE QUE QUIÉN SOY ES CÓMO Y PORQUÉ LO HAGO"
const MESSAGE_HEAD = "MÁS IMPORTANTE QUE QUIÉN SOY ES "
const MESSAGE_KEY_ONE = "CÓMO"
const MESSAGE_MID = " Y "
const MESSAGE_KEY_TWO = "PORQUÉ"
const MESSAGE_TAIL = " LO HAGO"

const DISABLED_STORAGE_KEY = "uplink-manifesto-disabled"

const GLYPHS = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#$%&@<>/\\_=+*[]{}^~"
const FIRST_DELAY_MS = 1400
const DECODE_MS = 1400
const HOLD_MS = 5200
const LEAVE_MS = 500
const INTERVAL_MS = 11000
const FRAME_MS = 36

type Phase = "idle" | "decoding" | "live" | "leaving"

const randomGlyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)]

function scrambleMessage(progress: number) {
  const revealed = Math.floor(progress * MESSAGE.length)
  return Array.from(MESSAGE, (char, index) => {
    if (char === " ") return char
    return index < revealed ? char : randomGlyph()
  }).join("")
}

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)")
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

const getReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches
const getReducedMotionOnServer = () => false

function readDisabledPreference(): boolean {
  try {
    return window.localStorage.getItem(DISABLED_STORAGE_KEY) === "1"
  } catch {
    return false
  }
}

function storeDisabledPreference() {
  try {
    window.localStorage.setItem(DISABLED_STORAGE_KEY, "1")
  } catch {
    // Sin almacenamiento disponible: se mantiene desactivado solo en esta visita.
  }
}

/**
 * Emite cada pocos segundos el manifiesto del operador como una transmisión de terminal:
 * los glifos se descifran, la señal se mantiene y se desvanece con un glitch.
 * El botón de la esquina lo desactiva de forma permanente en este navegador.
 */
export function ManifestoBroadcast() {
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotion,
    getReducedMotionOnServer
  )
  const [phase, setPhase] = useState<Phase>("idle")
  const [text, setText] = useState("")
  const [disabled, setDisabled] = useState(false)

  useEffect(() => {
    if (readDisabledPreference()) setDisabled(true)
  }, [])

  useEffect(() => {
    if (reducedMotion || disabled) return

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
        setText(scrambleMessage(progress))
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
  }, [reducedMotion, disabled])

  const disableBroadcast = () => {
    storeDisabledPreference()
    setDisabled(true)
  }

  if (disabled) return null

  const visible = reducedMotion || phase !== "idle"
  const settled = reducedMotion || phase === "live"
  const dataPhase = reducedMotion ? "live" : phase

  return (
    <div
      data-phase={dataPhase}
      className="manifesto-broadcast pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 sm:bottom-6 sm:pr-24 lg:pr-4"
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
        <button
          type="button"
          onClick={disableBroadcast}
          aria-label="Desactivar este mensaje para siempre"
          title="Desactivar este mensaje para siempre"
          className="manifesto-dismiss"
        >
          <X aria-hidden="true" className="size-3" />
        </button>
        <p className="manifesto-text" aria-hidden="true">
          <span className="manifesto-prompt">&gt;</span>
          {settled ? (
            <span className="manifesto-copy">
              {MESSAGE_HEAD}
              <span className="manifesto-accent">{MESSAGE_KEY_ONE}</span>
              {MESSAGE_MID}
              <span className="manifesto-accent">{MESSAGE_KEY_TWO}</span>
              {MESSAGE_TAIL}
            </span>
          ) : (
            <span className="manifesto-copy">{text}</span>
          )}
          <span className="manifesto-cursor" />
        </p>
        <span className="manifesto-progress" aria-hidden="true" />
      </div>
    </div>
  )
}
