"use client"

import {
  Download,
  Music,
  Pause,
  Play,
  SlidersHorizontal,
  Trash2,
  Upload,
  VolumeX,
  X,
} from "lucide-react"
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react"
import { clearLocalTrack, loadLocalTrack, saveLocalTrack } from "@/lib/audio-store"
import {
  DEFAULT_TRACK_ID,
  SYNTH_TRACKS,
  createHackerMusicEngine,
  isSynthTrackId,
  type HackerMusicEngine,
  type SynthTrackId,
} from "@/lib/hacker-audio"

const PLAY_KEY = "uplink-hacker-music"
const TRACK_KEY = "uplink-hacker-music-track"
const VOLUME_KEY = "uplink-hacker-music-volume"
const LOCAL_ID = "local"
const MAX_AUDIO_BYTES = 40 * 1024 * 1024

type Selection = SynthTrackId | typeof LOCAL_ID

interface LocalTrack {
  name: string
  type: string
  url: string
  blob: Blob
}

function isAudioFile(file: File) {
  if (file.type.startsWith("audio/")) return true
  return /\.(mp3|wav|ogg|oga|m4a|aac|flac|opus|webm)$/i.test(file.name)
}

function triggerDownload(url: string, fileName: string) {
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = fileName
  anchor.rel = "noopener"
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
}

/**
 * Reproductor de música de fondo: dos temas originales sintetizados en vivo con Web Audio
 * (bajo, arpegio, percusión y pad), carga de audio local recordado en IndexedDB,
 * control de volumen y descarga de la pista activa para escucharla sin conexión.
 * El navegador bloquea el audio sin un gesto previo, así que la preferencia guardada
 * se reanuda con el primer clic o tecla de la visita.
 */
export function HackerMusic() {
  const [panelOpen, setPanelOpen] = useState(false)
  const [selection, setSelection] = useState<Selection>(DEFAULT_TRACK_ID)
  const [localTrack, setLocalTrack] = useState<LocalTrack | null>(null)
  const [playing, setPlaying] = useState(false)
  const [volume, setVolume] = useState(0.7)
  const [notice, setNotice] = useState<string | null>(null)
  const [hydrated, setHydrated] = useState(false)

  const engineRef = useRef<HackerMusicEngine | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const panelRef = useRef<HTMLElement | null>(null)
  const optionsToggleRef = useRef<HTMLButtonElement | null>(null)
  const selectionRef = useRef<Selection>(DEFAULT_TRACK_ID)
  const localRef = useRef<LocalTrack | null>(null)
  const volumeRef = useRef(0.7)
  const playingRef = useRef(false)

  useEffect(() => {
    selectionRef.current = selection
  }, [selection])

  useEffect(() => {
    localRef.current = localTrack
  }, [localTrack])

  useEffect(() => {
    volumeRef.current = volume
  }, [volume])

  const stopAudioElement = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current = null
    }
  }, [])

  const stopPlayback = useCallback(() => {
    engineRef.current?.stop()
    stopAudioElement()
  }, [stopAudioElement])

  const playCurrent = useCallback(async (): Promise<boolean> => {
    const current = selectionRef.current
    try {
      if (current === LOCAL_ID) {
        const local = localRef.current
        if (!local) {
          setNotice("Carga un archivo de audio local para reproducirlo.")
          return false
        }
        engineRef.current?.stop()
        let audio = audioRef.current
        if (!audio || audio.dataset.track !== `local:${local.url}`) {
          audio?.pause()
          audio = new Audio(local.url)
          audio.loop = true
          audio.volume = volumeRef.current
          audio.dataset.track = `local:${local.url}`
          audioRef.current = audio
        }
        await audio.play()
        return true
      }

      stopAudioElement()
      let engine = engineRef.current
      if (!engine) {
        engine = createHackerMusicEngine(volumeRef.current)
        engineRef.current = engine
      }
      try {
        await engine.start(current)
        return true
      } catch {
        // Sin Web Audio: se usa la copia offline incluida en public/audio.
        const track = SYNTH_TRACKS.find((item) => item.id === current)
        if (!track) return false
        let audio = audioRef.current
        if (!audio || audio.dataset.track !== `file:${track.file}`) {
          audio?.pause()
          audio = new Audio(track.file)
          audio.loop = true
          audio.volume = volumeRef.current
          audio.dataset.track = `file:${track.file}`
          audioRef.current = audio
        }
        await audio.play()
        return true
      }
    } catch {
      setNotice("No se pudo reproducir el audio en este navegador.")
      return false
    }
  }, [stopAudioElement])

  const togglePlayback = useCallback(async () => {
    setNotice(null)
    if (playingRef.current) {
      playingRef.current = false
      setPlaying(false)
      stopPlayback()
      return
    }
    playingRef.current = true
    setPlaying(true)
    const started = await playCurrent()
    if (!started) {
      playingRef.current = false
      setPlaying(false)
    }
  }, [playCurrent, stopPlayback])

  // Preferencias guardadas y audio local persistente.
  useEffect(() => {
    let cancelled = false
    const load = async () => {
      let storedTrack: Selection = DEFAULT_TRACK_ID
      let storedVolume = 0.7
      try {
        const rawTrack = window.localStorage.getItem(TRACK_KEY)
        if (rawTrack === LOCAL_ID) storedTrack = LOCAL_ID
        else if (isSynthTrackId(rawTrack)) storedTrack = rawTrack
        const rawVolume = window.localStorage.getItem(VOLUME_KEY)
        if (rawVolume !== null) {
          const parsedVolume = Number(rawVolume)
          if (Number.isFinite(parsedVolume)) storedVolume = Math.min(1, Math.max(0, parsedVolume))
        }
      } catch {
        // Sin almacenamiento disponible: solo aplica a esta visita.
      }
      if (cancelled) return
      volumeRef.current = storedVolume
      setVolume(storedVolume)
      engineRef.current?.setVolume(storedVolume)
      if (audioRef.current) audioRef.current.volume = storedVolume

      let local: LocalTrack | null = null
      try {
        const saved = await loadLocalTrack()
        if (saved) {
          local = {
            name: saved.name,
            type: saved.type,
            url: URL.createObjectURL(saved.blob),
            blob: saved.blob,
          }
        }
      } catch {
        // IndexedDB no disponible o bloqueado: se sigue sin audio local recordado.
      }
      if (cancelled) {
        if (local) URL.revokeObjectURL(local.url)
        return
      }
      if (local) {
        localRef.current = local
        setLocalTrack(local)
      }
      const nextSelection: Selection =
        storedTrack === LOCAL_ID ? (local ? LOCAL_ID : DEFAULT_TRACK_ID) : storedTrack
      selectionRef.current = nextSelection
      setSelection(nextSelection)
      setHydrated(true)
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  // Reanudar música con el primer gesto si estaba activada en una visita anterior.
  useEffect(() => {
    if (!hydrated) return
    let stored = false
    try {
      stored = window.localStorage.getItem(PLAY_KEY) === "1"
    } catch {
      stored = false
    }
    if (!stored) return

    const resume = () => {
      window.removeEventListener("pointerdown", resume)
      window.removeEventListener("keydown", resume)
      if (playingRef.current) return
      playingRef.current = true
      setPlaying(true)
      void playCurrent().then((started) => {
        if (!started) {
          playingRef.current = false
          setPlaying(false)
        }
      })
    }
    window.addEventListener("pointerdown", resume)
    window.addEventListener("keydown", resume)
    return () => {
      window.removeEventListener("pointerdown", resume)
      window.removeEventListener("keydown", resume)
    }
  }, [hydrated, playCurrent])

  // Persistir preferencias de reproducción.
  useEffect(() => {
    if (!hydrated) return
    try {
      window.localStorage.setItem(TRACK_KEY, selection)
      window.localStorage.setItem(VOLUME_KEY, String(volume))
      window.localStorage.setItem(PLAY_KEY, playing ? "1" : "0")
    } catch {
      // Sin almacenamiento disponible.
    }
  }, [hydrated, selection, volume, playing])

  useEffect(() => {
    if (!panelOpen) return
    const panel = panelRef.current
    const firstControl = panel?.querySelector<HTMLElement>(
      'button:not([disabled]), select:not([disabled]), input:not([disabled]), [href]',
    )
    firstControl?.focus({ preventScroll: true })
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPanelOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      optionsToggleRef.current?.focus({ preventScroll: true })
    }
  }, [panelOpen])

  useEffect(() => {
    return () => {
      engineRef.current?.stop()
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current = null
      }
      if (localRef.current) URL.revokeObjectURL(localRef.current.url)
    }
  }, [])

  const handleSelect = useCallback(
    async (value: string) => {
      const next: Selection =
        value === LOCAL_ID ? LOCAL_ID : isSynthTrackId(value) ? value : DEFAULT_TRACK_ID
      selectionRef.current = next
      setSelection(next)
      setNotice(null)
      if (!playingRef.current) return
      stopPlayback()
      const started = await playCurrent()
      if (!started) {
        playingRef.current = false
        setPlaying(false)
      }
    },
    [playCurrent, stopPlayback]
  )

  const handleVolume = useCallback((value: number) => {
    const next = Math.min(1, Math.max(0, value))
    volumeRef.current = next
    setVolume(next)
    engineRef.current?.setVolume(next)
    if (audioRef.current) audioRef.current.volume = next
  }, [])

  const handleFile = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0]
      event.target.value = ""
      if (!file) return
      if (!isAudioFile(file)) {
        setNotice("Elige un archivo de audio válido (mp3, wav, ogg, m4a, flac…).")
        return
      }
      if (file.size > MAX_AUDIO_BYTES) {
        setNotice("El archivo supera 40 MB. Elige un audio más ligero.")
        return
      }

      if (localRef.current) URL.revokeObjectURL(localRef.current.url)
      const next: LocalTrack = {
        name: file.name,
        type: file.type || "audio/*",
        url: URL.createObjectURL(file),
        blob: file,
      }
      localRef.current = next
      selectionRef.current = LOCAL_ID
      setLocalTrack(next)
      setSelection(LOCAL_ID)
      setNotice(null)

      try {
        await saveLocalTrack(file, file.name, next.type)
      } catch {
        setNotice("Se reproduce ahora, pero el navegador no permitió recordarlo para la próxima visita.")
      }

      stopPlayback()
      playingRef.current = true
      setPlaying(true)
      const started = await playCurrent()
      if (!started) {
        playingRef.current = false
        setPlaying(false)
      }
    },
    [playCurrent, stopPlayback]
  )

  const handleRemoveLocal = useCallback(async () => {
    if (!localRef.current) return
    if (selectionRef.current === LOCAL_ID) {
      stopPlayback()
      playingRef.current = false
      setPlaying(false)
      selectionRef.current = DEFAULT_TRACK_ID
      setSelection(DEFAULT_TRACK_ID)
    }
    URL.revokeObjectURL(localRef.current.url)
    localRef.current = null
    setLocalTrack(null)
    setNotice(null)
    try {
      await clearLocalTrack()
    } catch {
      // El audio local se quitó de esta sesión aunque no se haya podido borrar de IndexedDB.
    }
  }, [stopPlayback])

  const handleDownload = useCallback(() => {
    setNotice(null)
    const current = selectionRef.current
    if (current === LOCAL_ID) {
      const local = localRef.current
      if (!local) {
        setNotice("Carga un archivo local para descargarlo.")
        return
      }
      triggerDownload(local.url, local.name)
      return
    }
    const track = SYNTH_TRACKS.find((item) => item.id === current) ?? SYNTH_TRACKS[0]
    triggerDownload(track.file, track.fileName)
  }, [])

  const activeTrack = selection === LOCAL_ID ? null : SYNTH_TRACKS.find((item) => item.id === selection) ?? SYNTH_TRACKS[0]
  const downloadHref = selection === LOCAL_ID ? localTrack?.url : activeTrack?.file
  const downloadName = selection === LOCAL_ID ? localTrack?.name : activeTrack?.fileName
  const downloadDescription =
    selection === LOCAL_ID
      ? `Descargar archivo local: ${localTrack?.name ?? "audio"}`
      : `Descargar pista activa: ${activeTrack?.title ?? "música de fondo"} (MP3)`
  const label = playing ? "Pausar música de fondo" : "Reproducir música de fondo"

  return (
    <>
      {panelOpen && (
        <section
          id="hacker-music-panel"
          ref={panelRef}
          className="music-panel surface-glass surface-elevated"
          role="dialog"
          aria-label="Reproductor de música de fondo"
        >
          <header className="music-panel-head">
            <div className="min-w-0">
              <p className="music-panel-title">Música de fondo</p>
              <p className="music-panel-sub">Temas originales · synthwave oscuro</p>
            </div>
            <button
              type="button"
              className="music-icon-btn"
              onClick={() => setPanelOpen(false)}
              aria-label="Cerrar reproductor"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </header>

          <div className="music-field">
            <label htmlFor="hacker-music-track" className="music-label">
              Pista
            </label>
            <select
              id="hacker-music-track"
              className="music-select"
              value={selection}
              onChange={(event) => void handleSelect(event.target.value)}
            >
              {SYNTH_TRACKS.map((track) => (
                <option key={track.id} value={track.id}>
                  {track.title} · {track.description}
                </option>
              ))}
              {localTrack && (
                <option value={LOCAL_ID}>Archivo local · {localTrack.name}</option>
              )}
            </select>
          </div>

          <div className="music-row">
            <button
              type="button"
              className="music-btn music-btn-primary"
              onClick={() => void togglePlayback()}
              aria-pressed={playing}
            >
              {playing ? (
                <Pause className="size-4" aria-hidden="true" />
              ) : (
                <Play className="size-4" aria-hidden="true" />
              )}
              {playing ? "Pausar" : "Reproducir"}
            </button>

            <label htmlFor="hacker-music-upload" className="music-btn music-btn-upload">
              <Upload className="size-4" aria-hidden="true" />
              <span>Cargar audio</span>
            </label>
            <input
              id="hacker-music-upload"
              type="file"
              accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac,.opus"
              className="sr-only"
              onChange={(event) => void handleFile(event)}
            />
          </div>

          <div className="music-field">
            <div className="music-label music-label-row">
              <label htmlFor="hacker-music-volume">Volumen</label>
              <span className="tabular-nums">{Math.round(volume * 100)}%</span>
            </div>
            <input
              id="hacker-music-volume"
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(volume * 100)}
              onChange={(event) => handleVolume(Number(event.target.value) / 100)}
              className="music-range"
            />
          </div>

          <button type="button" className="music-btn music-btn-ghost" onClick={handleDownload}>
            <Download className="size-4" aria-hidden="true" />
            Guardar audio en mi dispositivo
          </button>

          <div className="music-meta">
            <p className="music-hint">
              {activeTrack
                ? `${activeTrack.fileName} · incluido en la app, funciona sin Internet`
                : `Archivo local: ${localTrack?.name ?? ""}`}
            </p>
            {localTrack && (
              <button
                type="button"
                className="music-link-btn"
                onClick={() => void handleRemoveLocal()}
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                Quitar audio local
              </button>
            )}
          </div>

          {notice && (
            <p role="status" className="music-notice">
              {notice}
            </p>
          )}
        </section>
      )}

      {downloadHref && downloadName ? (
        <a
          href={downloadHref}
          download={downloadName}
          aria-label={downloadDescription}
          title={downloadDescription}
          className="music-download-toggle surface-glass surface-elevated fixed right-48 bottom-6 z-50 inline-flex size-12 items-center justify-center rounded-full border border-border text-foreground transition-transform duration-200 hover:scale-105 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:scale-95 motion-reduce:transition-none motion-reduce:hover:scale-100"
        >
          <Download aria-hidden="true" className="size-5" />
        </a>
      ) : null}

      <button
        ref={optionsToggleRef}
        type="button"
        onClick={() => setPanelOpen((open) => !open)}
        aria-label={panelOpen ? "Cerrar reproductor de música" : "Abrir reproductor de música"}
        aria-expanded={panelOpen}
        aria-controls={panelOpen ? "hacker-music-panel" : undefined}
        title="Elegir pista, volumen y descargar audio"
        className="music-options-toggle surface-glass surface-elevated fixed right-34 bottom-20 z-50 inline-flex size-9 items-center justify-center rounded-full border border-border text-foreground transition-transform duration-200 hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:scale-95 motion-reduce:transition-none motion-reduce:hover:scale-100"
      >
        <SlidersHorizontal aria-hidden="true" className="size-4" />
      </button>

      <button
        type="button"
        onClick={() => void togglePlayback()}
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
    </>
  )
}
