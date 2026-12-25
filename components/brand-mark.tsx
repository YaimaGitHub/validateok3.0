"use client"

import Image from "next/image"
import { cn } from "@/lib/utils"
import { openManifestoSpotlight } from "@/lib/manifesto"
import { setManifestoDisabled } from "@/lib/manifesto-preference"

interface BrandMarkProps {
  className?: string
}

export function BrandMark({ className }: BrandMarkProps) {
  const handleActivate = () => {
    setManifestoDisabled(false)
    openManifestoSpotlight()
  }

  return (
    <button
      type="button"
      onClick={handleActivate}
      aria-label="Ampliar el logotipo de UPLINK y mostrar el mensaje del manifiesto"
      aria-haspopup="dialog"
      title="Toca el logo para ver el manifiesto"
      className={cn(
        "brand-mark group relative h-12 w-12 shrink-0 cursor-pointer overflow-hidden rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none",
        className
      )}
    >
      <Image
        src="/brand/uplink-logo.jpg"
        alt=""
        fill
        priority
        sizes="96px"
        className="brand-mark-photo object-cover object-center"
      />
    </button>
  )
}
