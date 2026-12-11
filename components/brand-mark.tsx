"use client"

import { useId } from "react"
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
  const gradientId = `santa-hat-${useId().replace(/:/g, "")}`

  return (
    <svg
      viewBox="0 0 40 28"
      className="santa-hat pointer-events-none absolute -top-3.5 left-1/2 w-8 -translate-x-1/2 -rotate-12"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: "var(--santa-hat-start)" }} />
          <stop offset="1" style={{ stopColor: "var(--santa-hat-end)" }} />
        </linearGradient>
      </defs>
      <path d="M4 20C9 10 18 5 33 4 27 8 25 13 26 20Z" fill={`url(#${gradientId})`} />
      <path
        d="M9 16.5C12 12 17 9 22 8"
        fill="none"
        strokeLinecap="round"
        strokeWidth="1.4"
        style={{ stroke: "var(--santa-fur)", opacity: 0.45 }}
      />
      <rect x="2" y="18" width="30" height="7" rx="3.5" style={{ fill: "var(--santa-fur)" }} />
      <circle className="santa-pompom" cx="33" cy="4" r="3.4" style={{ fill: "var(--santa-fur)" }} />
    </svg>
  )
}
