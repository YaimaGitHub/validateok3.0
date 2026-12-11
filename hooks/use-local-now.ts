"use client"

import { useEffect, useState } from "react"

/** Hora local del navegador. Devuelve null hasta montar el componente para no desincronizar el render del servidor. */
export function useLocalNow(): Date | null {
  const [now, setNow] = useState<Date | null>(null)

  useEffect(() => {
    setNow(new Date())
  }, [])

  return now
}
