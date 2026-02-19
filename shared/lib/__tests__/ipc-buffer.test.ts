import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createStreamBuffer } from '../ipc-buffer'

describe('createStreamBuffer', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('buffers items and flushes after intervalMs', () => {
    const send = vi.fn()
    const buffer = createStreamBuffer<string>(send, {
      intervalMs: 50,
      merge: (items) => items.join(''),
    })

    buffer.push('a')
    buffer.push('b')
    buffer.push('c')

    expect(send).not.toHaveBeenCalled()

    vi.advanceTimersByTime(50)

    expect(send).toHaveBeenCalledOnce()
    expect(send).toHaveBeenCalledWith('abc')
  })

  it('does not send if buffer is empty on flush', () => {
    const send = vi.fn()
    const buffer = createStreamBuffer<string>(send, {
      intervalMs: 50,
      merge: (items) => items.join(''),
    })

    buffer.flush()

    expect(send).not.toHaveBeenCalled()
  })

  it('flush() sends immediately and resets timer', () => {
    const send = vi.fn()
    const buffer = createStreamBuffer<string>(send, {
      intervalMs: 50,
      merge: (items) => items.join(''),
    })

    buffer.push('x')
    buffer.push('y')
    buffer.flush()

    expect(send).toHaveBeenCalledOnce()
    expect(send).toHaveBeenCalledWith('xy')

    // Timer should be cleared — no double send
    vi.advanceTimersByTime(100)
    expect(send).toHaveBeenCalledOnce()
  })

  it('destroy() flushes remaining items', () => {
    const send = vi.fn()
    const buffer = createStreamBuffer<string>(send, {
      intervalMs: 50,
      merge: (items) => items.join(''),
    })

    buffer.push('1')
    buffer.push('2')
    buffer.destroy()

    expect(send).toHaveBeenCalledOnce()
    expect(send).toHaveBeenCalledWith('12')
  })

  it('handles multiple flush cycles', () => {
    const send = vi.fn()
    const buffer = createStreamBuffer<string>(send, {
      intervalMs: 50,
      merge: (items) => items.join(''),
    })

    buffer.push('a')
    vi.advanceTimersByTime(50)
    expect(send).toHaveBeenCalledWith('a')

    buffer.push('b')
    buffer.push('c')
    vi.advanceTimersByTime(50)
    expect(send).toHaveBeenCalledTimes(2)
    expect(send).toHaveBeenLastCalledWith('bc')
  })

  it('uses default intervalMs of 50 when not specified', () => {
    const send = vi.fn()
    const buffer = createStreamBuffer<string>(send, {
      merge: (items) => items.join(''),
    })

    buffer.push('test')

    vi.advanceTimersByTime(49)
    expect(send).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1)
    expect(send).toHaveBeenCalledWith('test')
  })

  it('works with complex merge for CopilotStreamChunk-like objects', () => {
    type Chunk = { type: 'text'; content: string }
    const send = vi.fn()
    const buffer = createStreamBuffer<Chunk>(send, {
      intervalMs: 50,
      merge: (chunks) => ({
        type: 'text' as const,
        content: chunks.map((c) => c.content).join(''),
      }),
    })

    buffer.push({ type: 'text', content: 'Hol' })
    buffer.push({ type: 'text', content: 'a ' })
    buffer.push({ type: 'text', content: 'mundo' })

    vi.advanceTimersByTime(50)

    expect(send).toHaveBeenCalledWith({
      type: 'text',
      content: 'Hola mundo',
    })
  })

  it('does not start a new timer if one is already running', () => {
    const send = vi.fn()
    const buffer = createStreamBuffer<string>(send, {
      intervalMs: 50,
      merge: (items) => items.join(''),
    })

    buffer.push('a')
    vi.advanceTimersByTime(30)
    buffer.push('b')
    vi.advanceTimersByTime(20)

    // First timer fires at 50ms from first push
    expect(send).toHaveBeenCalledOnce()
    expect(send).toHaveBeenCalledWith('ab')
  })
})
