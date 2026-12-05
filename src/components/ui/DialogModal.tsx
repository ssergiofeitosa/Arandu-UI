import React, { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

interface DialogModalProps {
  open: boolean
  onClose: () => void
  labelledBy: string
  maxWidthClass?: string
  className?: string
  fullScreen?: boolean
  panelRef?: React.RefObject<HTMLDivElement | null>
  children: React.ReactNode
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

export function DialogModal({
  open,
  onClose,
  labelledBy,
  maxWidthClass = 'max-w-xl',
  className,
  fullScreen = false,
  panelRef: externalPanelRef,
  children,
}: DialogModalProps) {
  const internalPanelRef = useRef<HTMLDivElement>(null)
  const panelRef = externalPanelRef ?? internalPanelRef
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return

    const previousFocus = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const focusTimer = window.setTimeout(() => {
      const panel = panelRef.current
      if (!panel) return
      const preferred = panel.querySelector<HTMLElement>(
        '[data-autofocus], input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])',
      )
      const firstFocusable = preferred ?? panel.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)
      ;(firstFocusable ?? panel).focus()
    }, 0)

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (document.fullscreenElement) {
          return
        }
        event.preventDefault()
        onCloseRef.current()
        return
      }

      if (event.key !== 'Tab') return
      const panel = panelRef.current
      if (!panel) return

      const focusables = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      )
      if (focusables.length === 0) {
        event.preventDefault()
        panel.focus()
        return
      }

      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      const active = document.activeElement as HTMLElement | null

      if (event.shiftKey) {
        if (!active || active === first || !panel.contains(active)) {
          event.preventDefault()
          last.focus()
        }
      } else if (!active || active === last || !panel.contains(active)) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      window.clearTimeout(focusTimer)
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      if (previousFocus && typeof previousFocus.focus === 'function') {
        previousFocus.focus()
      }
    }
  }, [open])

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose()
        }
      }}
      className={cn(
        'fixed inset-0 z-[400] flex items-center justify-center bg-shadow-grey/50 backdrop-blur-sm',
        fullScreen ? 'p-0' : 'p-4',
      )}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={cn(
          'w-full overflow-y-auto border border-border bg-surface shadow-2xl focus:outline-none',
          fullScreen
            ? 'h-[100dvh] max-h-[100dvh] max-w-none rounded-none border-0'
            : cn('max-h-[90vh] rounded-lg', maxWidthClass),
          className,
        )}
      >
        {children}
      </div>
    </div>
  )
}
