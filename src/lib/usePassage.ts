import { useEffect, useState } from 'react'
import { useApp } from '@/store/AppStore'
import type { ResolvedPassage } from '@/types'
import { resolvePassage, resolvePassages } from './bible'

export function usePassage(ref: string | null | undefined): { passage: ResolvedPassage | null; loading: boolean; error: string | null } {
  const app = useApp()
  const version = app.data.settings.translation
  const [passage, setPassage] = useState<ResolvedPassage | null>(null)
  const [loading, setLoading] = useState(Boolean(ref))
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    if (!ref) {
      setPassage(null)
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    resolvePassage(ref, version)
      .then((res) => {
        if (!cancelled) setPassage(res)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load passage')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [ref, version])

  return { passage, loading, error }
}

export function usePassages(refs: string[]): { passages: ResolvedPassage[]; loading: boolean; error: string | null } {
  const app = useApp()
  const version = app.data.settings.translation
  const key = refs.join('|')
  const [passages, setPassages] = useState<ResolvedPassage[]>([])
  const [loading, setLoading] = useState(refs.length > 0)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const list = key ? key.split('|') : []
    if (list.length === 0) {
      setPassages([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    resolvePassages(list, version)
      .then((res) => {
        if (!cancelled) setPassages(res)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load passages')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [key, version])

  return { passages, loading, error }
}
