import { useId } from "react"

interface HackerIconProps {
  className?: string
}

/** Figura encapuchada con ojos de neón: el logotipo del sistema. */
export function HackerIcon({ className }: HackerIconProps) {
  const id = useId().replace(/:/g, "")

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
      focusable="false"
      style={{ color: "var(--neon)" }}
    >
      <defs>
        <filter id={`glow-${id}`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.2" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient id={`hood-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#12331f" />
          <stop offset="1" stopColor="#06120b" />
        </linearGradient>
      </defs>
      <path
        d="M32 7C20 7 13 16 13 28c0 6 2 11 5 15L11 57h42l-7-14c3-4 5-9 5-15C51 16 44 7 32 7Z"
        fill={`url(#hood-${id})`}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        filter={`url(#glow-${id})`}
      />
      <path
        d="M32 15c-7 0-11 5-11 12 0 8 4 14 11 14s11-6 11-14c0-7-4-12-11-12Z"
        fill="#000"
        stroke="currentColor"
        strokeOpacity=".5"
      />
      <g className="hacker-eyes" fill="currentColor" filter={`url(#glow-${id})`}>
        <path d="M24.5 25.5l6 2.2-5.5 2.4z" />
        <path d="M39.5 25.5l-6 2.2 5.5 2.4z" />
      </g>
      <path d="M27 35.5h10" stroke="currentColor" strokeOpacity=".7" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M19 52l5-3m21 3l-5-3" stroke="currentColor" strokeOpacity=".6" strokeLinecap="round" />
    </svg>
  )
}
