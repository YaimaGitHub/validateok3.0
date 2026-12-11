"use client"

import { Shield } from "lucide-react"
import { useLocalNow } from "@/hooks/use-local-now"
import { isChristmasSeason } from "@/lib/local-time"
import { cn } from "@/lib/utils"

interface BrandMarkProps {
  className?: string
}

export function BrandMark({ className }: BrandMarkProps) {
  const now = useLocalNow()
  const showSantaHat = now !== null && isChristmasSeason(now)

  return (
    <div
      className={cn(
        "brand-mark relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground",
        className
      )}
    >
      <Shield className="h-5 w-5" aria-hidden="true" />
      {showSantaHat && <SantaHat />}
    </div>
  )
}

function SantaHat() {
  return (
    <svg
      viewBox="0 0 32 20"
      className="pointer-events-none absolute -top-3 left-1/2 w-7 -translate-x-1/2 -rotate-12 drop-shadow-sm"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M3 16C5 6 13 -1 27 3 21 6 19 10 21 16Z" className="fill-destructive" />
      <circle cx="27" cy="3" r="3" className="fill-background" />
      <rect x="0" y="14" width="32" height="6" rx="3" className="fill-background" />
    </svg>
  )
}
