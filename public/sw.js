/* Girma offline shell service worker.
 * Caches the app shell and every same-origin asset on first use so the Bible,
 * devotionals, plans, quizzes, prayer journal and notes keep working offline.
 * Navigation is network-first (fresh deploys are picked up immediately) with a
 * cached-shell fallback; hashed static assets are cache-first.
 */
const VERSION = 'girma-shell-v5'
const CACHE = `${VERSION}`
const SHELL_URL = new URL('./', self.location.href).href
const INDEX_URL = new URL('index.html', SHELL_URL).href

const PRECACHE = [
  SHELL_URL,
  INDEX_URL,
  new URL('manifest.webmanifest', SHELL_URL).href,
  new URL('icons/icon-192.png', SHELL_URL).href,
  new URL('icons/icon-512.png', SHELL_URL).href,
  new URL('icons/icon-maskable-512.png', SHELL_URL).href,
  new URL('art/sunrise.webp', SHELL_URL).href,
  new URL('art/still-waters.webp', SHELL_URL).href,
  new URL('art/olive-branch.webp', SHELL_URL).href,
  new URL('art/lamp.webp', SHELL_URL).href,
  new URL('art/mountain-path.webp', SHELL_URL).href,
  new URL('art/dove.webp', SHELL_URL).href,
  new URL('art/open-book.webp', SHELL_URL).href,
  new URL('art/mustard-seed.webp', SHELL_URL).href,
  new URL('art/shepherd.webp', SHELL_URL).href,
  new URL('art/vine.webp', SHELL_URL).href,
]

async function addWithRetry(cache, url, attempts = 4) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      await cache.add(new Request(url, { cache: 'reload' }))
      return true
    } catch {
      if (attempt < attempts - 1) await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)))
    }
  }
  return false
}

async function precache() {
  const cache = await caches.open(CACHE)
  await Promise.allSettled(PRECACHE.map((url) => addWithRetry(cache, url)))
  // Also cache the hashed JS/CSS entry bundles referenced by index.html so a
  // single visit is enough to launch the app offline.
  try {
    const res = await fetch(new Request(INDEX_URL, { cache: 'reload' }))
    if (res.ok) {
      const html = await res.clone().text()
      await cache.put(INDEX_URL, res)
      await cache.put(SHELL_URL, new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }))
      const assets = new Set(html.match(/assets\/[A-Za-z0-9._-]+\.(?:js|css|woff2?)/g) || [])
      await Promise.allSettled(
        [...assets].map((asset) => addWithRetry(cache, new URL(asset, SHELL_URL).href)),
      )
    }
  } catch {
    /* Offline or unexpected shell markup: the runtime cache will fill in as assets load. */
  }
  // Save every bundled Bible version (one lazy chunk per book) so reading,
  // searching and switching versions work in airplane mode after first visit.
  try {
    const manifestUrl = new URL('bible-chunks.json', SHELL_URL).href
    const res = await fetch(new Request(manifestUrl, { cache: 'reload' }))
    if (res.ok) {
      const files = await res.json()
      if (Array.isArray(files)) {
        const queue = files.map((file) => new URL(file, SHELL_URL).href)
        const failed = []
        for (let i = 0; i < queue.length; i += 12) {
          const results = await Promise.all(
            queue.slice(i, i + 12).map(async (url) => ((await addWithRetry(cache, url)) ? null : url)),
          )
          failed.push(...results.filter(Boolean))
        }
        // One slower sequential pass for transient host errors (for example rate limits).
        for (const url of failed) await addWithRetry(cache, url)
      }
    }
  } catch {
    /* Bible chunks are cached on first use by the runtime handler above. */
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.endsWith('.apk')) return

  // Navigations: try the network, fall back to the cached app shell when the
  // network fails (offline) or the edge returns an error page.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE)
        let fresh = null
        try {
          fresh = await fetch(request)
          if (fresh && fresh.ok) {
            cache.put(INDEX_URL, fresh.clone()).catch(() => {})
            cache.put(SHELL_URL, fresh.clone()).catch(() => {})
            return fresh
          }
        } catch {
          /* offline: fall through to the cached shell */
        }
        const cached = (await cache.match(INDEX_URL, { ignoreVary: true })) || (await cache.match(SHELL_URL, { ignoreVary: true }))
        if (cached) return cached
        if (fresh) return fresh
        return new Response(
          '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Girma — Offline</title></head><body style="font-family:Georgia,serif;background:#f4efe5;color:#1b2a23;text-align:center;padding:48px 24px"><h1 style="font-weight:500">Girma</h1><p>You are offline and the app shell has not been saved yet. Reconnect once, then Girma will be available offline.</p></body></html>',
          { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
        )
      })(),
    )
    return
  }

  // Static assets (including lazy Bible book chunks): cache-first, then network.
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE)
      const cached = await cache.match(request, { ignoreVary: true })
      if (cached) return cached
      try {
        const response = await fetch(request)
        if (response && response.status === 200 && response.type === 'basic') {
          cache.put(request, response.clone()).catch(() => {})
        }
        return response
      } catch {
        return cached || Response.error()
      }
    })(),
  )
})
