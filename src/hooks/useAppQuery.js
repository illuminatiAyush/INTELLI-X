import { useState, useEffect, useCallback, useRef } from 'react'

// Bounded LRU cache (prevents unbounded heap growth during long sessions)
const MAX_CACHE_ENTRIES = 120
const DEFAULT_STALE_TIME = 30000

const cacheStore = new Map() // key -> { value, fetchedAt }
const inFlightRequests = new Map() // key -> Promise (request deduplication)

function getCacheEntry(key) {
  if (!cacheStore.has(key)) return null
  const entry = cacheStore.get(key)
  // Refresh LRU recency
  cacheStore.delete(key)
  cacheStore.set(key, entry)
  return entry
}

function setCacheEntry(key, value) {
  if (cacheStore.has(key)) {
    cacheStore.delete(key)
  } else if (cacheStore.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cacheStore.keys().next().value
    if (oldestKey !== undefined) cacheStore.delete(oldestKey)
  }
  cacheStore.set(key, { value, fetchedAt: Date.now() })
}

export const useAppQuery = (key, fetchFn, options = {}) => {
  const {
    staleTime = DEFAULT_STALE_TIME,
    enabled = true,
    onSuccess = null,
  } = options

  const initialEntry = key ? getCacheEntry(key) : null
  const [data, setData] = useState(initialEntry ? initialEntry.value : null)
  const [loading, setLoading] = useState(!initialEntry && enabled)
  const [error, setError] = useState(null)

  const fetchFnRef = useRef(fetchFn)
  fetchFnRef.current = fetchFn
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const fetchData = useCallback(async (force = false) => {
    if (!key) return

    const existing = getCacheEntry(key)
    const now = Date.now()
    const isFresh = existing && !force && now - existing.fetchedAt <= staleTime

    if (isFresh) {
      if (mountedRef.current) {
        setData(existing.value)
        setLoading(false)
      }
      return
    }

    // Stale-while-revalidate: keep stale data visible without full loading flash
    if (!existing && mountedRef.current) {
      setLoading(true)
    }

    try {
      // Request coalescing: share in-flight promise across concurrent mounts
      let promise = !force ? inFlightRequests.get(key) : null
      if (!promise) {
        promise = Promise.resolve(fetchFnRef.current()).finally(() => {
          inFlightRequests.delete(key)
        })
        inFlightRequests.set(key, promise)
      }

      const result = await promise
      setCacheEntry(key, result)
      if (mountedRef.current) {
        setData(result)
        setError(null)
        if (onSuccess) onSuccess(result)
      }
    } catch (err) {
      console.error(`Error fetching ${key}:`, err)
      if (mountedRef.current) {
        setError(err)
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false)
      }
    }
  }, [key, staleTime, onSuccess])

  useEffect(() => {
    if (enabled) {
      fetchData(false)
    }
  }, [key, enabled, fetchData])

  const refetch = useCallback(() => fetchData(true), [fetchData])
  const currentEntry = key ? getCacheEntry(key) : null
  const isStale = !currentEntry || Date.now() - currentEntry.fetchedAt > staleTime

  return { data, loading, error, refetch, isStale }
}

// Clear exact cache key, prefix, or entire cache
export const clearAppCache = (key, { prefix = false } = {}) => {
  if (!key) {
    cacheStore.clear()
    return
  }
  if (prefix) {
    for (const k of Array.from(cacheStore.keys())) {
      if (String(k).startsWith(String(key))) {
        cacheStore.delete(k)
      }
    }
    return
  }
  cacheStore.delete(key)
}

// Preload helper with deduplication
export const preloadQuery = async (key, fetchFn) => {
  if (!key || getCacheEntry(key)) return
  if (inFlightRequests.has(key)) return inFlightRequests.get(key)
  try {
    const promise = Promise.resolve(fetchFn()).finally(() => {
      inFlightRequests.delete(key)
    })
    inFlightRequests.set(key, promise)
    const result = await promise
    setCacheEntry(key, result)
  } catch (err) {
    console.error(`Preload error for ${key}:`, err)
  }
}
