const memory = new Map<string, string>()

function hasLocalStorage(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false
    const probe = '__grace_probe__'
    localStorage.setItem(probe, '1')
    localStorage.removeItem(probe)
    return true
  } catch {
    return false
  }
}

const available = hasLocalStorage()

export function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = available ? localStorage.getItem(key) : memory.get(key)
    if (raw == null) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function writeJSON(key: string, value: unknown): boolean {
  try {
    const raw = JSON.stringify(value)
    if (available) localStorage.setItem(key, raw)
    else memory.set(key, raw)
    return true
  } catch (err) {
    console.warn('[storage] unable to persist', key, err)
    return false
  }
}

export function removeKey(key: string): void {
  try {
    if (available) localStorage.removeItem(key)
    else memory.delete(key)
  } catch {
    /* ignore */
  }
}

export function storageAvailable(): boolean {
  return available
}
