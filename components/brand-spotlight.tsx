"use client"

import Image from "next/image"
import { useEffect, useState } from "react"
import { X } from "lucide-react"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  MANIFESTO_MESSAGE,
  MANIFESTO_OPEN_EVENT,
  MANIFESTO_PARTS,
  announceSpotlight,
  scrambleManifesto,
} from "@/lib/manifesto"

const DECODE_MS = 1100
const FRAME_MS = 40

/**
 * Foco ampliado del logotipo: al tocar la marca se abre este panel con la imagen
 * en grande y el manifiesto descifrándose. Se cierra con Escape, con el botón o
 * tocando fuera.
 */
export function BrandSpotlight() {
  const [open, setOpen] = useState(false)
  const [decoded, setDecoded] = useState(true)
  const [text, setText] = useState(MANIFESTO_MESSAGE)

  useEffect(() => {
    const onOpen = () => setOpen(true)
    window.addEventListener(MANIFESTO_OPEN_EVENT, onOpen)
    return () => window.removeEventListener(MANIFESTO_OPEN_EVENT, onOpen)
  }, [])

  useEffect(() => {
    announceSpotlight(open)
  }, [open])

  useEffect(() => {
    if (!open) return

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDecoded(true)
      setText(MANIFESTO_MESSAGE)
      return
    }

    setDecoded(false)
    const startedAt = performance.now()
    setText(scrambleManifesto(0))
    const timer = window.setInterval(() => {
      const progress = Math.min(1, (performance.now() - startedAt) / DECODE_MS)
      if (progress >= 1) {
        window.clearInterval(timer)
        setText(MANIFESTO_MESSAGE)
        setDecoded(true)
        return
      }
      setText(scrambleManifesto(progress))
    }, FRAME_MS)

    return () => window.clearInterval(timer)
  }, [open])

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent showCloseButton={false} className="brand-spotlight">
        <span className="brand-spotlight-beam" aria-hidden="true" />
        <p className="brand-spotlight-meta" aria-hidden="true">
          <span className="brand-spotlight-rec" />
          SEÑAL ACTIVA // MANIFIESTO TX-0x1F
        </p>
        <DialogTitle className="sr-only">Manifiesto de UPLINK</DialogTitle>
        <DialogDescription className="sr-only">{MANIFESTO_MESSAGE}</DialogDescription>
        <div className="brand-spotlight-logo">
          <Image
            src="/brand/uplink-logo.jpg"
            alt="Logotipo de UPLINK ampliado"
            fill
            sizes="(min-width: 640px) 208px, 160px"
            className="object-cover object-center"
          />
        </div>
        <p className="brand-spotlight-text" aria-hidden="true">
          <span className="brand-spotlight-prompt">&gt;</span>
          <span>
            {decoded ? (
              <>
                {MANIFESTO_PARTS.head}
                <span className="brand-spotlight-accent">{MANIFESTO_PARTS.keyOne}</span>
                {MANIFESTO_PARTS.mid}
                <span className="brand-spotlight-accent">{MANIFESTO_PARTS.keyTwo}</span>
                {MANIFESTO_PARTS.tail}
              </>
            ) : (
              text
            )}
          </span>
          <span className="brand-spotlight-cursor" />
        </p>
        <div className="brand-spotlight-actions">
          <DialogClose asChild>
            <button type="button" className="manifesto-dismiss">
              <X aria-hidden="true" className="size-3" />
              Cerrar
            </button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  )
}
