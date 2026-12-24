/**
 * Local audio library persistence backed by IndexedDB.
 * Stores audio File/Blob data directly on-device so imported tracks stay
 * available across sessions on both web and Capacitor Android WebView.
 */

export interface LocalTrackRecord {
  id: string
  title: string
  artist: string
  fileName: string
  mimeType: string
  size: number
  durationMs: number
  addedAt: number
  blob: Blob
}

export type LocalTrackMeta = Omit<LocalTrackRecord, 'blob'>

const DB_NAME = 'girma-local-music'
const DB_VERSION = 1
const STORE_NAME = 'tracks'

const memoryStore = new Map<string, LocalTrackRecord>()

function hasIndexedDB(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null
}

let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' })
        store.createIndex('addedAt', 'addedAt', { unique: false })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => {
      dbPromise = null
      reject(req.error ?? new Error('Unable to open local music library.'))
    }
  })
  return dbPromise
}

function toMeta(record: LocalTrackRecord): LocalTrackMeta {
  const { blob: _blob, ...meta } = record
  return meta
}

export async function listLocalTracks(): Promise<LocalTrackMeta[]> {
  if (!hasIndexedDB()) {
    return Array.from(memoryStore.values())
      .map(toMeta)
      .sort((a, b) => b.addedAt - a.addedAt)
  }
  const db = await openDb()
  return new Promise<LocalTrackMeta[]>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const store = tx.objectStore(STORE_NAME)
    const req = store.getAll()
    req.onsuccess = () => {
      const rows = (req.result as LocalTrackRecord[]) ?? []
      resolve(rows.map(toMeta).sort((a, b) => b.addedAt - a.addedAt))
    }
    req.onerror = () => reject(req.error ?? new Error('Could not read local music library.'))
  })
}

export async function getLocalTrackBlob(id: string): Promise<Blob | null> {
  if (!hasIndexedDB()) {
    return memoryStore.get(id)?.blob ?? null
  }
  const db = await openDb()
  return new Promise<Blob | null>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const store = tx.objectStore(STORE_NAME)
    const req = store.get(id)
    req.onsuccess = () => {
      const record = req.result as LocalTrackRecord | undefined
      resolve(record?.blob ?? null)
    }
    req.onerror = () => reject(req.error ?? new Error('Could not load audio file from device storage.'))
  })
}

export async function saveLocalTrack(record: LocalTrackRecord): Promise<void> {
  if (!hasIndexedDB()) {
    memoryStore.set(record.id, record)
    return
  }
  const db = await openDb()
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    store.put(record)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('Could not save audio file. Storage may be full.'))
    tx.onabort = () => reject(tx.error ?? new Error('Could not save audio file. Storage may be full.'))
  })
}

export async function updateLocalTrackDuration(id: string, durationMs: number): Promise<void> {
  if (!Number.isFinite(durationMs) || durationMs <= 0) return
  if (!hasIndexedDB()) {
    const existing = memoryStore.get(id)
    if (existing) memoryStore.set(id, { ...existing, durationMs })
    return
  }
  const db = await openDb()
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const getReq = store.get(id)
    getReq.onsuccess = () => {
      const existing = getReq.result as LocalTrackRecord | undefined
      if (!existing) return
      store.put({ ...existing, durationMs })
    }
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('Could not update track duration.'))
  })
}

export async function deleteLocalTrack(id: string): Promise<void> {
  if (!hasIndexedDB()) {
    memoryStore.delete(id)
    return
  }
  const db = await openDb()
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('Could not remove track.'))
  })
}

export async function clearLocalTracks(): Promise<void> {
  if (!hasIndexedDB()) {
    memoryStore.clear()
    return
  }
  const db = await openDb()
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).clear()
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('Could not clear local music library.'))
  })
}
