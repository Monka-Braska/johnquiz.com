export async function shareContent(title: string, text: string, url?: string): Promise<'shared' | 'copied' | 'failed'> {
  const shareData: ShareData = { title, text, ...(url ? { url } : {}) }
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await navigator.share(shareData)
      return 'shared'
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return 'failed'
  }
  const payload = url ? `${text}\n${url}` : text
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(payload)
      return 'copied'
    }
  } catch {
    /* fall through */
  }
  try {
    const area = document.createElement('textarea')
    area.value = payload
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    document.execCommand('copy')
    document.body.removeChild(area)
    return 'copied'
  } catch {
    return 'failed'
  }
}

export const APP_NAME = 'Girma'
export const APP_TAGLINE = 'A quiet place with God, every day.'
export const APP_VERSION = '1.0.0'
export const ANDROID_APK_URL =
  'https://github.com/Monka-Braska/johnquiz.com/releases/latest/download/girma-debug.apk'
