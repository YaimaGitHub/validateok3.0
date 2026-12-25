"use client"

import { useCallback, useEffect, useRef, useState } from "react"

const SESSION_KEY = "uplink.boot.seen"

const BOOT_STEPS = [
  { tag: "OK", text: "enlazando shell segura uplink://node-7f" },
  { tag: "OK", text: "canal cifrado aes-256-gcm establecido" },
  { tag: "OK", text: "verificando firma bcrypt del núcleo" },
  { tag: "OK", text: "montando consola de licencias v3.0" },
]

const LINE_MS = 115
const BOOT_MS = BOOT_STEPS.length * LINE_MS + 240
const GRANT_MS = 700
const LEAVE_MS = 360

type Phase = "boot" | "granted" | "leaving"

/**
 * Secuencia de arranque de terminal que cubre la pantalla una vez por sesión
 * (~1,6 s). Se omite con cualquier tecla o clic y no se muestra con "reducir movimiento".
 */
export function BootSequence() {
  const [visible, setVisible] = useState(false)
  const [phase, setPhase] = useState<Phase>("boot")
  const [shown, setShown] = useState(0)
  const timers = useRef<number[]>([])

  const clearTimers = useCallback(() => {
    for (const id of timers.current) window.clearTimeout(id)
    timers.current = []
  }, [])

  const dismiss = useCallback(() => {
    clearTimers()
    setPhase("leaving")
    timers.current.push(window.setTimeout(() => setVisible(false), LEAVE_MS))
  }, [clearTimers])

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    try {
      if (window.sessionStorage.getItem(SESSION_KEY)) return
      window.sessionStorage.setItem(SESSION_KEY, "1")
    } catch {
      // Con el almacenamiento bloqueado se muestra igualmente una vez por carga.
    }
    setVisible(true)
  }, [])

  useEffect(() => {
    if (!visible) return

    BOOT_STEPS.forEach((_, index) => {
      timers.current.push(window.setTimeout(() => setShown(index + 1), (index + 1) * LINE_MS))
    })
    timers.current.push(window.setTimeout(() => setPhase("granted"), BOOT_MS))
    timers.current.push(window.setTimeout(() => setPhase("leaving"), BOOT_MS + GRANT_MS))
    timers.current.push(window.setTimeout(() => setVisible(false), BOOT_MS + GRANT_MS + LEAVE_MS))

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      dismiss()
    }
    window.addEventListener("keydown", onKeyDown)

    return () => {
      window.removeEventListener("keydown", onKeyDown)
      clearTimers()
    }
  }, [visible, dismiss, clearTimers])

  if (!visible) return null

  return (
    <div className="boot-screen" data-phase={phase} aria-hidden="true" onPointerDown={dismiss}>
      <div className="boot-frame">
        <div className="boot-head">
          <span>UPLINK SECURE SHELL</span>
          <span>v3.0 // NODE 7F</span>
        </div>

        <ul className="boot-log">
          {BOOT_STEPS.slice(0, shown).map((step) => (
            <li key={step.text}>
              <span className="boot-tag">[{step.tag}]</span>
              <span className="boot-line">{step.text}</span>
            </li>
          ))}
        </ul>

        <div className="boot-meter">
          <span>descifrando consola</span>
          <span className="boot-meter-track">
            <span className="boot-meter-fill" style={{ animationDuration: `${BOOT_MS}ms` }} />
          </span>
        </div>

        {phase !== "boot" && <p className="boot-grant">ACCESO CONCEDIDO</p>}

        <p className="boot-skip">pulse cualquier tecla para omitir</p>
      </div>
    </div>
  )
}
