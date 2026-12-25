export const BREACH_EVENT = "uplink:breach"

export type BreachTone = "granted" | "denied" | "alert"

export interface BreachDetail {
  label?: string
  tone?: BreachTone
}

export const BREACH_LABELS = {
  forged: "LICENCIA FORJADA",
  vipForged: "LICENCIA VIP FORJADA",
  verified: "ACCESO CONCEDIDO",
  denied: "ACCESO DENEGADO",
  expired: "LICENCIA VENCIDA",
  pending: "ACTIVACIÓN PENDIENTE",
  reissued: "LICENCIA REEMITIDA",
  hashed: "HASH FORJADO",
} as const

/** Dispara el destello global de intrusión que escucha BreachFx. */
export function triggerBreach(label: string, tone: BreachTone = "granted") {
  if (typeof window === "undefined") return
  window.dispatchEvent(new CustomEvent<BreachDetail>(BREACH_EVENT, { detail: { label, tone } }))
}

export function triggerValidationBreach(result: {
  isValid: boolean
  isExpired?: boolean
  isPending?: boolean
}) {
  if (!result.isValid) {
    triggerBreach(BREACH_LABELS.denied, "denied")
    return
  }
  if (result.isPending) {
    triggerBreach(BREACH_LABELS.pending, "alert")
    return
  }
  if (result.isExpired) {
    triggerBreach(BREACH_LABELS.expired, "denied")
    return
  }
  triggerBreach(BREACH_LABELS.verified, "granted")
}
