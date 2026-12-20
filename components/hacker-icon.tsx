import { useId } from "react"

interface HackerIconProps {
  className?: string
}

/** Operador de élite: capucha angular, visor rojo, respirador y trazas de circuito dentro de un escudo hexagonal. */
export function HackerIcon({ className }: HackerIconProps) {
  const id = useId().replace(/:/g, "")

  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true" focusable="false">
      <defs>
        <filter id={`glow-${id}`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.1" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient id={`hood-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#14391f" />
          <stop offset="1" stopColor="#050f09" />
        </linearGradient>
      </defs>
      <path d="M32 2 58 17v30L32 62 6 47V17Z" fill="#040a06" stroke="#00ff9c" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M32 2v4M58 17l-3.5 2M58 47l-3.5-2M32 62v-4M6 47l3.5-2M6 17l3.5 2" stroke="#00ff9c" strokeOpacity=".6" strokeLinecap="round" />
      <path d="M13 31H8v-7M51 31h5v-7M16 43h-5v6" stroke="#00ff9c" strokeOpacity=".55" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="8" cy="23" r="1.4" fill="#00ff9c" />
      <circle cx="56" cy="23" r="1.4" fill="#00ff9c" />
      <circle cx="11" cy="50" r="1.4" fill="#00ff9c" />
      <path d="M32 9l12 6 3 12-2 13 6 14H13l6-14-2-13 3-12Z" fill={`url(#hood-${id})`} stroke="#00ff9c" strokeWidth="1.6" strokeLinejoin="round" filter={`url(#glow-${id})`} />
      <path d="M32 17l9 4 1 12-5 9H27l-5-9 1-12Z" fill="#000" stroke="#00ff9c" strokeOpacity=".55" strokeLinejoin="round" />
      <path d="M23.5 27l7.5 1.6-1.2 2.8-6.3-1.4Z M40.5 27l-7.5 1.6 1.2 2.8 6.3-1.4Z" fill="#ff2e4d" filter={`url(#glow-${id})`} />
      <path d="M32 31.5v4" stroke="#00ff9c" strokeOpacity=".45" strokeLinecap="round" />
      <path d="M28 37.5h8M28.5 40h7M29.5 42.3h5" stroke="#00ff9c" strokeOpacity=".8" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M27 54l3-3h4l3 3" stroke="#00ff9c" strokeOpacity=".5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
