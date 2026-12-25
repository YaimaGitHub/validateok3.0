"use client"

import { Music, VolumeX } from "lucide-react"
import { useCallback, useEffect, useRef, useState } from "react"
import { createHackerAmbience, type HackerAmbience } from "@/lib/hacker-audio"

const STORAGE_KEY = "uplink-hacker-music"

/**
 * Interruptor de música ambiental hacker. El navegador bloquea el audio sin un
 * gesto previo, así que la preferencia guardada se reanuda con el primer clic o
 * tecla de la visita.
 */
export function HackerMusic() {
  const [playing, setPlaying] = useState(false)
  const engineRef = useRef<HackerAmbience | null>(null)
  const playingRef = useRef(false)

  const startMusic = useCallback(async () => {
    if (engineRef.current) return true
    try {
      const engine = createHackerAmbience()
      await engine.start()
      engineRef.current = engine
      return true
    } catch {
      return false
    }
  }, [])

  const stopMusic = useCallback(() => {
    engineRef.current?.stop()
    engineRef.current = null
  }, [])

  useEffect(() => {
    let stored = false
    try {
      stored = window.localStorage.getItem(STORAGE_KEY) === "1"
    } catch {
      stored = false
    }
    if (!stored) return

    function removeListeners() {
      window.removeEventListener("pointerdown", resumeOnGesture)
      window.removeEventListener("keydown", resumeOnGesture)
    }
    function resumeOnGesture() {
      removeListeners()
      void startMusic().then((started) => {
        playingRef.current = started
        setPlaying(started)
      })
    }
    window.addEventListener("pointerdown", resumeOnGesture)
    window.addEventListener("keydown", resumeOnGesture)
    return removeListeners
  }, [startMusic])

  useEffect(() => () => stopMusic(), [stopMusic])

  const toggle = useCallback(async () => {
    if (playingRef.current) {
      playingRef.current = false
      setPlaying(false)
      stopMusic()
      try {
        window.localStorage.setItem(STORAGE_KEY, "0")
      } catch {
        // Sin almacenamiento disponible: la preferencia solo aplica a esta visita.
      }
      return
    }

    playingRef.current = true
    setPlaying(true)
    try {
      window.localStorage.setItem(STORAGE_KEY, "1")
    } catch {
      // Sin almacenamiento disponible: la preferencia solo aplica a esta visita.
    }
    const started = await startMusic()
    if (!started) {
      playingRef.current = false
      setPlaying(false)
    }
  }, [startMusic, stopMusic])

  const label = playing ? "Desactivar música de fondo hacker" : "Activar música de fondo hacker"

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      aria-pressed={playing}
      title={label}
      data-playing={playing ? "true" : undefined}
      className="music-toggle surface-glass surface-elevated fixed right-34 bottom-6 z-50 inline-flex size-12 items-center justify-center rounded-full border border-border text-foreground transition-transform duration-200 hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:scale-95 motion-reduce:transition-none motion-reduce:hover:scale-100"
    >
      {playing ? (
        <Music aria-hidden="true" className="size-5" />
      ) : (
        <VolumeX aria-hidden="true" className="size-5" />
      )}
    </button>
  )
}
