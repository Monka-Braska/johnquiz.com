import { useCallback, useEffect, useState } from 'react'

export interface ParsedRoute {
  path: string
  segments: string[]
  query: URLSearchParams
}

export function parseHash(hash: string): ParsedRoute {
  const raw = hash.replace(/^#/, '') || '/'
  const [pathPart, queryPart = ''] = raw.split('?')
  const path = pathPart.startsWith('/') ? pathPart : `/${pathPart}`
  const segments = path
    .split('/')
    .filter(Boolean)
    .map((s) => {
      try {
        return decodeURIComponent(s)
      } catch {
        return s
      }
    })
  return { path, segments, query: new URLSearchParams(queryPart) }
}

export function navigate(to: string | number, options: { replace?: boolean } = {}): void {
  if (typeof to === 'number') {
    window.history.go(to)
    return
  }
  const target = `#${to.startsWith('/') ? to : `/${to}`}`
  if (window.location.hash === target) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    return
  }
  if (options.replace) {
    window.history.replaceState(null, '', target)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  } else {
    window.location.hash = target
  }
}

export function buildPath(path: string, params: Record<string, string | number | undefined | null> = {}): string {
  const search = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') search.set(k, String(v))
  }
  const qs = search.toString()
  return qs ? `${path}?${qs}` : path
}

export function useRoute(): ParsedRoute & {
  navigate: (to: string | number, options?: { replace?: boolean }) => void
  setQuery: (patch: Record<string, string | undefined>) => void
} {
  const [hash, setHash] = useState(() => (typeof window === 'undefined' ? '#/' : window.location.hash || '#/'))
  useEffect(() => {
    const onChange = () => setHash(window.location.hash || '#/')
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  const parsed = parseHash(hash)

  // Scroll to top on path change (not on query-only changes).
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [parsed.path])

  const setQuery = useCallback(
    (patch: Record<string, string | undefined>) => {
      const next = new URLSearchParams(window.location.hash.split('?')[1] ?? '')
      for (const [k, v] of Object.entries(patch)) {
        if (v === undefined) next.delete(k)
        else next.set(k, v)
      }
      const qs = next.toString()
      navigate(`${parsed.path}${qs ? `?${qs}` : ''}`, { replace: true })
    },
    [parsed.path],
  )

  return { ...parsed, navigate, setQuery }
}
