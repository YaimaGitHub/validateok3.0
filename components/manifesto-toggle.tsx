"use client"

import { Megaphone, MegaphoneOff } from "lucide-react"
import { useSyncExternalStore } from "react"
import { setManifestoDisabled, useManifestoDisabled } from "@/lib/manifesto-preference"

const subscribeToNothing = () => () => {}

export function ManifestoToggle() {
  const disabled = useManifestoDisabled()
  const isMounted = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false
  )
  const isDisabled = isMounted && disabled
  const label = isDisabled
    ? "Activar mensaje del manifiesto"
    : "Desactivar mensaje del manifiesto definitivamente"

  return (
    <button
      type="button"
      onClick={() => setManifestoDisabled(!isDisabled)}
      aria-label={label}
      aria-pressed={isDisabled}
      title={label}
      className="surface-glass surface-elevated fixed right-20 bottom-6 z-50 inline-flex size-12 items-center justify-center rounded-full border border-border text-foreground transition-transform duration-200 hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:scale-95 motion-reduce:transition-none motion-reduce:hover:scale-100"
    >
      {isDisabled ? (
        <Megaphone aria-hidden="true" className="size-5" />
      ) : (
        <MegaphoneOff aria-hidden="true" className="size-5" />
      )}
    </button>
  )
}
