import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { db } from './db'
import type { DogMap } from './types'

/** Undefined until the first read. */
export function useDogs(): DogMap | undefined {
  const list = useLiveQuery(() => db.dogs.toArray(), [])
  return useMemo(() => list && new Map(list.map((d) => [d.id, d])), [list])
}

export function usePhoto(id?: string): string | undefined {
  const row = useLiveQuery(async () => (id ? await db.photos.get(id) : undefined), [id])
  const blob = row?.blob
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) return setUrl(undefined)
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url
}

const onHash = (cb: () => void) => {
  addEventListener('hashchange', cb)
  return () => removeEventListener('hashchange', cb)
}
export function useRoute(): string[] {
  const hash = useSyncExternalStore(onHash, () => location.hash)
  return hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent)
}
export const go = (path: string) => void (location.hash = `#/${path}`)

export interface Pair {
  sireId?: string
  damId?: string
}
const KEY = 'beardie-pair'
export function usePair(): [Pair, (p: Pair) => void] {
  const [pair, set] = useState<Pair>(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? '{}')
    } catch {
      return {}
    }
  })
  return [pair, (p) => (localStorage.setItem(KEY, JSON.stringify(p)), set(p))]
}
