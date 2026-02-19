/**
 * Creates a buffer that accumulates items and flushes them periodically.
 * Used to reduce IPC message frequency during streaming operations.
 *
 * @param send - Function called with merged data on each flush
 * @param options.intervalMs - Flush interval in ms (default: 50)
 * @param options.merge - Function to merge buffered items into a single payload
 */
export function createStreamBuffer<T>(
  send: (data: T) => void,
  options: { intervalMs?: number; merge: (buffer: T[]) => T }
): {
  push: (data: T) => void
  flush: () => void
  destroy: () => void
} {
  const intervalMs = options.intervalMs ?? 50
  let buffer: T[] = []
  let timer: ReturnType<typeof setTimeout> | null = null

  function flush() {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
    if (buffer.length === 0) return
    const merged = options.merge(buffer)
    buffer = []
    send(merged)
  }

  function push(data: T) {
    buffer.push(data)
    if (timer === null) {
      timer = setTimeout(flush, intervalMs)
    }
  }

  function destroy() {
    flush()
  }

  return { push, flush, destroy }
}
