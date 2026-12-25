"use client"

import { useSyncExternalStore } from "react"

const DISABLED_STORAGE_KEY = "uplink-manifesto-disabled"
const CHANGE_EVENT = "uplink-manifesto-change"

function readDisabled(): boolean {
  try {
    return window.localStorage.getItem(DISABLED_STORAGE_KEY) === "1"
  } catch {
    return false
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange)
  window.addEventListener("storage", onChange)
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange)
    window.removeEventListener("storage", onChange)
  }
}

const getDisabledOnServer = () => false

export function setManifestoDisabled(disabled: boolean) {
  try {
    if (disabled) {
      window.localStorage.setItem(DISABLED_STORAGE_KEY, "1")
    } else {
      window.localStorage.removeItem(DISABLED_STORAGE_KEY)
    }
  } catch {
    // Sin almacenamiento disponible: el cambio solo aplica a esta visita.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

export function useManifestoDisabled(): boolean {
  return useSyncExternalStore(subscribe, readDisabled, getDisabledOnServer)
}
