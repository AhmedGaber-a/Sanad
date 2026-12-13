'use client'
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

export type ToastType = 'success' | 'error' | 'info'

interface ToastItem {
  id: string
  message: string
  type: ToastType
}

interface ToastContextValue {
  toast: (message: string, type?: ToastType) => void
}

const ToastContext = createContext<ToastContextValue>({
  toast: () => {},
})

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

  const dismiss = useCallback((id: string) => {
    const timer = timersRef.current.get(id)
    if (timer) {
      clearTimeout(timer)
      timersRef.current.delete(id)
    }
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const toast = useCallback(
    (message: string, type: ToastType = 'info') => {
      const trimmed = String(message || '').trim()
      if (!trimmed) return
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      setToasts((prev) => [...prev.slice(-3), { id, message: trimmed, type }])
      const timer = setTimeout(() => {
        dismiss(id)
      }, 4200)
      timersRef.current.set(id, timer)
    },
    [dismiss]
  )

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      timers.forEach((timer) => clearTimeout(timer))
      timers.clear()
    }
  }, [])

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-4 end-4 z-[90] flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
        >
          {toasts.map((item) => {
            const styles =
              item.type === 'success'
                ? 'border-sanad-success/35 bg-[#EDF5F1] text-[#2D5442]'
                : item.type === 'error'
                  ? 'border-sanad-error/35 bg-[#FAEEEE] text-[#8E3B3B]'
                  : 'border-sanad-silver bg-white text-sanad-navy'

            const Icon =
              item.type === 'success'
                ? CheckCircle2
                : item.type === 'error'
                  ? AlertCircle
                  : Info

            return (
              <div
                key={item.id}
                role={item.type === 'error' ? 'alert' : 'status'}
                className={cn(
                  'pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-3 shadow-sanad-md transition-all',
                  styles
                )}
              >
                <Icon className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
                <p className="flex-1 min-w-0 text-sm font-medium leading-snug break-words">
                  {item.message}
                </p>
                <button
                  type="button"
                  onClick={() => dismiss(item.id)}
                  aria-label="إغلاق الإشعار"
                  className="shrink-0 rounded-lg p-1 opacity-70 hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-sanad-navy/30"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )
          })}
        </div>
      )}
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}
