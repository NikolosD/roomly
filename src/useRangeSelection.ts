import { useEffect, useRef, useState, type PointerEvent, type TouchEvent } from 'react'
import { OPEN, CLOSE, type Draft } from './bookings'
import { time } from './dates'
import { selectRange, type Interval, type Selection } from './selection'

export function useRangeSelection(date: string, onCreate: (draft: Draft) => void) {
  const track = useRef<HTMLDivElement>(null)
  const [selection, setSelection] = useState<Selection | null>(null)
  const active = useRef<AbortController | null>(null)
  const suppressClick = useRef(false)
  useEffect(() => () => active.current?.abort(), [])

  function begin(gap: Interval, y: number, touch: boolean) {
    active.current?.abort()
    const session = new AbortController()
    const { signal } = session
    active.current = session
    suppressClick.current = false
    const minute = (clientY: number) => {
      const rect = track.current!.getBoundingClientRect()
      return OPEN + ((clientY - rect.top) / rect.height) * (CLOSE - OPEN)
    }
    const origin = minute(y)
    let dragged = false
    function preview(clientY: number) {
      dragged = true
      suppressClick.current = true
      setSelection(selectRange(gap, origin, minute(clientY)))
    }
    const timer = touch ? window.setTimeout(() => preview(y), 350) : undefined
    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      active.current = null
      setSelection(null)
    })
    function cancel() {
      suppressClick.current = true
      session.abort()
    }
    function finish(clientY: number) {
      session.abort()
      if (!dragged) return
      const range = selectRange(gap, origin, minute(clientY))
      onCreate({ date, start: time(range.start), end: time(range.end) })
    }
    window.addEventListener('blur', cancel, { signal })
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape') cancel()
      },
      { signal },
    )
    if (touch) {
      // Only claim the scroll gesture once the long press has completed.
      window.addEventListener(
        'touchmove',
        (e) => {
          if (e.touches.length !== 1) return cancel()
          const next = e.touches[0].clientY
          if (!dragged) {
            if (Math.abs(next - y) > 6) cancel()
            return
          }
          if (e.cancelable) e.preventDefault()
          preview(next)
        },
        { signal, passive: false },
      )
      window.addEventListener(
        'touchend',
        (e) => {
          if (dragged && e.cancelable) e.preventDefault()
          finish(e.changedTouches[0].clientY)
        },
        { signal, passive: false },
      )
      window.addEventListener('touchcancel', cancel, { signal })
    } else {
      window.addEventListener(
        'pointermove',
        (e) => {
          if (dragged || Math.abs(e.clientY - y) >= 4) preview(e.clientY)
        },
        { signal },
      )
      window.addEventListener('pointerup', (e) => finish(e.clientY), { signal })
      window.addEventListener('pointercancel', cancel, { signal })
    }
  }

  function slotProps(gap: Interval, draft: Draft) {
    return {
      onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
        if (e.pointerType === 'touch' || e.button !== 0 || !e.isPrimary) return
        e.currentTarget.setPointerCapture(e.pointerId)
        begin(gap, e.clientY, false)
      },
      onTouchStart: (e: TouchEvent) => {
        if (e.touches.length === 1) begin(gap, e.touches[0].clientY, true)
        else active.current?.abort()
      },
      onClick: (e: React.MouseEvent) => {
        if (!e.detail || !suppressClick.current) onCreate(draft)
      },
    }
  }
  return { track, selection, slotProps }
}
