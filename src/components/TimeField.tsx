import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { time } from '../dates'

type Props = {
  label: string
  value: string
  onChange: (value: string) => void
  options: number[]
}

// Native time inputs can switch to 12-hour display based on the OS locale.
function typedTime(raw: string) {
  const cleaned = raw.replace(/[^0-9:]/g, '')
  if (cleaned.includes(':')) return cleaned
  if (cleaned.length < 3) return cleaned
  if (cleaned.length === 3 && cleaned.startsWith('9')) return '09:' + cleaned.slice(1)
  return cleaned.slice(0, 2) + ':' + cleaned.slice(2, 4)
}

export function TimeField({ label, value, onChange, options }: Props) {
  const field = useRef<HTMLInputElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const listId = useId()
  const [active, setActive] = useState<number | null>(null)
  const open = active !== null && options.length > 0
  const index = Math.min(active ?? 0, options.length - 1)

  function show() {
    const nearest = options.findIndex((n) => time(n) >= value)
    setActive(nearest < 0 ? 0 : nearest)
  }
  function pick(n: number) {
    onChange(time(n))
    setActive(null)
  }

  // The menu is in the top layer so the dialog's scroll area never clips it.
  useLayoutEffect(() => {
    if (!open) return
    const input = field.current!
    const list = menu.current!
    function position() {
      const box = input.getBoundingClientRect()
      const below = window.innerHeight - box.bottom - 16
      const above = box.top - 16
      const up = below < 218 && above > below
      Object.assign(list.style, {
        width: Math.max(116, box.width) + 'px',
        maxHeight: Math.min(218, up ? above : below) + 'px',
        left: Math.min(box.left, window.innerWidth - 128) + 'px',
        top: up ? 'auto' : box.bottom + 6 + 'px',
        bottom: up ? window.innerHeight - box.top + 6 + 'px' : 'auto',
      })
    }
    position()
    list.showPopover()
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    return () => {
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
      list.hidePopover()
    }
  }, [open])

  useLayoutEffect(() => {
    if (open) menu.current?.children[index]?.scrollIntoView({ block: 'nearest' })
  }, [open, index])

  function navigate(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) show()
      else
        setActive(
          Math.max(0, Math.min(options.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1))),
        )
    } else if (open && event.key === 'Enter') {
      event.preventDefault()
      pick(options[index])
    } else if (open && event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      setActive(null)
    }
  }

  return (
    <div className="time-field">
      <input
        ref={field}
        aria-label={label}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="none"
        aria-activedescendant={open ? listId + '-' + index : undefined}
        inputMode="numeric"
        type="text"
        autoComplete="off"
        value={value}
        maxLength={5}
        placeholder="чч:мм"
        required
        onClick={(event) => {
          if (open) setActive(null)
          else {
            event.currentTarget.select()
            show()
          }
        }}
        onKeyDown={navigate}
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => {
          setActive(null)
          onChange(typedTime(event.target.value))
        }}
        onBlur={() => {
          setActive(null)
          if (/^\d{1,2}$/.test(value)) onChange(value.padStart(2, '0') + ':00')
          else if (/^\d:\d\d$/.test(value)) onChange('0' + value)
        }}
      />
      <ChevronDown className="time-chevron" size={16} aria-hidden />
      <div
        ref={menu}
        id={listId}
        role="listbox"
        aria-label={label === 'Начало' ? 'Время начала' : 'Время окончания'}
        className="time-menu"
        popover="manual"
        onMouseDown={(e) => e.preventDefault()}
      >
        {open &&
          options.map((n, i) => {
            const selected = time(n) === value
            return (
              <div
                role="option"
                id={listId + '-' + i}
                key={n}
                aria-selected={selected}
                className={i === index ? 'active' : ''}
                onClick={() => pick(n)}
              >
                {time(n)}
                {selected && <Check size={16} aria-hidden />}
              </div>
            )
          })}
      </div>
    </div>
  )
}
