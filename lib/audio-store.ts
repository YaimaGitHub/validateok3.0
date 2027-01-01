const DB_NAME = "uplink-audio"
const DB_VERSION = 1
const STORE_NAME = "tracks"
const LOCAL_KEY = "local-track"

export interface StoredLocalTrack {
  blob: Blob
  name: string
  type: string
  savedAt: number
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB no está disponible en este navegador"))
      return
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error("No se pudo abrir IndexedDB"))
  })
}

/** Guarda el audio local elegido para recordarlo entre visitas sin conexión. */
export async function saveLocalTrack(blob: Blob, name: string, type: string): Promise<void> {
  const db = await openDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite")
      const record: StoredLocalTrack = { blob, name, type, savedAt: Date.now() }
      tx.objectStore(STORE_NAME).put(record, LOCAL_KEY)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error ?? new Error("No se pudo guardar el audio"))
      tx.onabort = () => reject(tx.error ?? new Error("No se pudo guardar el audio"))
    })
  } finally {
    db.close()
  }
}

export async function loadLocalTrack(): Promise<StoredLocalTrack | null> {
  const db = await openDatabase()
  try {
    return await new Promise<StoredLocalTrack | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly")
      const request = tx.objectStore(STORE_NAME).get(LOCAL_KEY)
      request.onsuccess = () => {
        const value = request.result as StoredLocalTrack | undefined
        if (!value || !(value.blob instanceof Blob) || value.blob.size === 0) {
          resolve(null)
          return
        }
        resolve(value)
      }
      request.onerror = () => reject(request.error ?? new Error("No se pudo leer el audio"))
    })
  } finally {
    db.close()
  }
}

export async function clearLocalTrack(): Promise<void> {
  const db = await openDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite")
      tx.objectStore(STORE_NAME).delete(LOCAL_KEY)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error ?? new Error("No se pudo borrar el audio"))
      tx.onabort = () => reject(tx.error ?? new Error("No se pudo borrar el audio"))
    })
  } finally {
    db.close()
  }
}
