import { useEffect, useRef, useState } from 'react'
import { serializeLedger, todayISO } from '../core'
import {
  readLibrary,
  refreshed,
  planWrite,
  storageKey,
  previousStorageKey,
  type Update,
} from './storage'
export type { Book, Library, Update } from './storage'

const temporary = 'Storage unavailable. Back up changes before leaving.'

export function useLibrary() {
  const [initial] = useState(readLibrary)
  const [data, setData] = useState(initial.data)
  const [broken, setBroken] = useState(initial.broken)
  const [conflict, setConflict] = useState(false)
  // After a quota or access error, keep this session in memory. A later
  // successful write must never silently replace work from another tab.
  const memory = useRef(!initial.readable)
  const [temporaryOnly, setTemporaryOnly] = useState(memory.current)
  const warning = temporaryOnly
    ? temporary
    : broken.includes(data.active)
      ? 'This calendar could not be read. Your saved copy is untouched.'
      : null

  function temporaryMode() {
    memory.current = true
    setTemporaryOnly(true)
  }

  const update: Update = (changes, after) => {
    // Keep validation synchronous so the editor can report input errors.
    if (changes.personal) serializeLedger(changes.personal)
    if (changes.sample) serializeLedger(changes.sample)
    setConflict(false)
    function commit() {
      if (memory.current) {
        setData((current) => ({ ...current, ...changes }))
        after?.()
        return
      }
      const latest = readLibrary()
      const result = planWrite(data, changes, latest)
      setBroken(latest.broken)
      setData(result.data)
      if (result.kind === 'conflict') {
        setConflict(true)
        return
      }
      if (result.kind === 'write') {
        try {
          localStorage.setItem(storageKey, result.raw)
        } catch {
          temporaryMode()
        }
      } else temporaryMode()
      after?.()
      return result.kind === 'write' && !memory.current
    }
    // The Web Locks API serializes read/merge/write across tabs. Older
    // engines still check for stale input directly before writing.
    const locks = navigator.locks
    if (memory.current || !locks) commit()
    else
      void locks
        .request(storageKey, async () => {
          // WebKit can release a Web Lock before publishing the new localStorage
          // value to another tab. Keep the lock for a short propagation window
          // after saving. The UI has already updated, only queued edits wait.
          if (commit()) await new Promise<void>((resume) => window.setTimeout(resume, 100))
        })
        .catch(() => {
          temporaryMode()
          setData((current) => ({ ...current, ...changes }))
          after?.()
        })
  }

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (memory.current) return
      if (event.key !== storageKey && event.key !== previousStorageKey && event.key !== null) return
      const remote = readLibrary()
      if (!remote.readable) return temporaryMode()
      setBroken(remote.broken)
      setData((current) => refreshed(current, remote))
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  return { data, warning, conflict, update, clearConflict: () => setConflict(false) }
}

// Refresh across local midnight and when returning to the app.
export function useToday() {
  const [today, setToday] = useState(() => todayISO())
  useEffect(() => {
    let timer = 0
    function check() {
      clearTimeout(timer)
      const now = new Date()
      setToday(todayISO(now))
      const midnight = new Date(now)
      midnight.setHours(24, 0, 0, 10)
      timer = window.setTimeout(check, midnight.getTime() - now.getTime())
    }
    check()
    window.addEventListener('focus', check)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.removeEventListener('focus', check)
      document.removeEventListener('visibilitychange', check)
      clearTimeout(timer)
    }
  }, [])
  return today
}
