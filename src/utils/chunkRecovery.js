import { lazy } from 'react'

const CHUNK_RELOAD_KEY = 'ix_chunk_reload_ts'
const RELOAD_COOLDOWN_MS = 15000

const CHUNK_ERROR_PATTERNS = [
  'failed to fetch dynamically imported module',
  'importing a module script failed',
  'error loading dynamically imported module',
  'chunkloaderror',
  'unable to preload css',
]

export function isChunkLoadError(error) {
  if (!error) return false
  const message = String(error?.message || error).toLowerCase()
  const name = String(error?.name || '').toLowerCase()
  return (
    name.includes('chunkloaderror') ||
    CHUNK_ERROR_PATTERNS.some((pattern) => message.includes(pattern))
  )
}

export function recoverFromChunkError() {
  try {
    const lastReload = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || '0')
    if (Date.now() - lastReload > RELOAD_COOLDOWN_MS) {
      sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()))
      window.location.reload()
      return true
    }
  } catch {
    // Ignore storage restriction errors in private browsing modes
  }
  return false
}

export function lazyWithRetry(importer) {
  return lazy(async () => {
    try {
      return await importer()
    } catch (error) {
      if (isChunkLoadError(error)) {
        if (recoverFromChunkError()) {
          // Hold suspense while the browser navigates to the fresh index.html
          return new Promise(() => {})
        }
      }
      throw error
    }
  })
}

let listenerRegistered = false
export function registerChunkPreloadListener() {
  if (listenerRegistered || typeof window === 'undefined') return
  listenerRegistered = true
  window.addEventListener('vite:preloadError', (event) => {
    if (recoverFromChunkError()) {
      event?.preventDefault?.()
    }
  })
}
