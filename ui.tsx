import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useI18n } from '../lib/i18n'

/* ---------- Toasts ---------- */
type ToastKind = 'success' | 'error' | 'info'
interface ToastItem { id: number; kind: ToastKind; text: string }
const ToastCtx = createContext<(kind: ToastKind, text: string) => void>(() => undefined)
export const useToast = () => useContext(ToastCtx)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const idRef = useRef(0)
  const push = useCallback((kind: ToastKind, text: string) => {
    const id = ++idRef.current
    setItems((p) => [...p, { id, kind, text }])
    setTimeout(() => setItems((p) => p.filter((i) => i.id !== id)), 4500)
  }, [])
  const color = { success: 'bg-emerald-600', error: 'bg-red-600', info: 'bg-brand-600' }
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[100] flex flex-col items-center gap-2 px-3" role="status" aria-live="polite">
        {items.map((i) => (
          <div key={i.id} className={`pointer-events-auto max-w-md rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg ${color[i.kind]}`}>
            {i.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

/* ---------- Modal / Confirm ---------- */
export function Modal({ open, onClose, title, children, wide }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean
}) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.stopPropagation()}
        className={`card max-h-[92vh] w-full overflow-y-auto rounded-b-none p-5 sm:rounded-b-2xl ${wide ? 'sm:max-w-3xl' : 'sm:max-w-md'}`}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-extrabold">{title}</h2>
          <button className="btn-ghost !px-2 !py-1" onClick={onClose} aria-label="close">✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function ConfirmModal({ open, title, message, onConfirm, onClose, danger }: {
  open: boolean; title: string; message: string; onConfirm: () => void | Promise<void>; onClose: () => void; danger?: boolean
}) {
  const { t } = useI18n()
  const [busy, setBusy] = useState(false)
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="mb-5 text-sm">{message}</p>
      <div className="flex justify-end gap-2">
        <button className="btn-ghost" onClick={onClose}>{t('cancel')}</button>
        <button className={danger ? 'btn-danger' : 'btn-primary'} disabled={busy}
          onClick={async () => { setBusy(true); try { await onConfirm() } finally { setBusy(false); onClose() } }}>
          {t('confirm')}
        </button>
      </div>
    </Modal>
  )
}

/* ---------- Misc ---------- */
export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 p-10 text-slate-500">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
      {label && <span className="text-sm">{label}</span>}
    </div>
  )
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return <div className="space-y-2 p-4">{Array.from({ length: rows }).map((_, i) => <div key={i} className="skeleton h-9 w-full" />)}</div>
}

export function Empty({ text }: { text: string }) {
  return <div className="p-10 text-center text-sm text-slate-400">{text}</div>
}

export function StatCard({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="card p-4">
      <div className="text-xs font-semibold text-slate-500 dark:text-slate-300">{label}</div>
      <div className="mt-1 text-2xl font-extrabold text-brand-600 dark:text-sky-300">{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-400">{hint}</div>}
    </div>
  )
}

export function Footer() {
  return (
    <footer className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
      <a href="https://ahmedhafezfrontend-ah13.netlify.app" target="_blank" rel="noopener noreferrer"
         className="font-semibold hover:underline">Developed by AH13</a>
    </footer>
  )
}

export function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  const toggle = () => {
    const next = !dark
    setDark(next)
    document.documentElement.classList.toggle('dark', next)
    try { localStorage.setItem('theme', next ? 'dark' : 'light') } catch { /* ignore */ }
  }
  return <button className="btn-ghost !px-3 !py-1.5" onClick={toggle} aria-label="theme">{dark ? '☀️' : '🌙'}</button>
}

export function LangToggle() {
  const { lang, setLang } = useI18n()
  return <button className="btn-ghost !px-3 !py-1.5" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>{lang === 'ar' ? 'EN' : 'ع'}</button>
}
