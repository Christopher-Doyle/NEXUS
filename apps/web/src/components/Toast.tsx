import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { CircleAlert, CircleCheck, X } from 'lucide-react'
import { Icon } from './Icon'

type Toast = { id: number; message: string; tone: 'success' | 'error' }
type Notify = (message: string, tone?: Toast['tone']) => void

const ToastContext = createContext<Notify>(() => undefined)

/**
 * Non-blocking supplementary status messages. The live region is polite and
 * deliberately not role="status" so pages keep a single status landmark for
 * their own inline confirmations.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const next = useRef(1)
  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])
  const notify = useCallback<Notify>(
    (message, tone = 'success') => {
      const id = next.current++
      setToasts((current) => [...current.slice(-2), { id, message, tone }])
      window.setTimeout(() => dismiss(id), 6000)
    },
    [dismiss],
  )
  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="toast-region" aria-live="polite" aria-relevant="additions">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast toast--${toast.tone}`}>
            <Icon icon={toast.tone === 'success' ? CircleCheck : CircleAlert} size={18} />
            <p>{toast.message}</p>
            <button
              type="button"
              className="icon-button icon-button--ghost"
              aria-label="Dismiss notification"
              onClick={() => dismiss(toast.id)}
            >
              <Icon icon={X} size={16} weight="semibold" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): Notify {
  return useContext(ToastContext)
}
