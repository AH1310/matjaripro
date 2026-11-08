import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'

export interface StoreCtx {
  id: string
  name: string
  country: 'SA' | 'EG' | null
  currency: 'SAR' | 'EGP'
  timezone: string
  tax_enabled: boolean
  tax_rate: number
  phone: string | null
  whatsapp: string | null
  address: string | null
  logo_url: string | null
  allow_negative_stock: boolean
  is_active: boolean
  role: 'owner' | 'manager' | 'cashier'
  license: { plan: string; status: string; expires_at: string | null; max_devices: number; valid: boolean } | null
  features: string[]
}

export interface MyRequest {
  id: string; store_name: string; country: string | null
  status: 'pending' | 'approved' | 'rejected'; reject_reason: string | null; created_at: string
}

export interface MyContext { is_admin: boolean; stores: StoreCtx[]; requests: MyRequest[] }

interface AuthState {
  session: Session | null
  ctx: MyContext | null
  loading: boolean
  activeStore: StoreCtx | null
  setActiveStoreId: (id: string) => void
  refresh: () => Promise<void>
  signOut: () => Promise<void>
}

const Ctx = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [ctx, setCtx] = useState<MyContext | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeId, setActiveId] = useState<string | null>(() => {
    try { return localStorage.getItem('activeStore') } catch { return null }
  })

  const loadCtx = useCallback(async () => {
    // الصلاحيات تأتي من قاعدة البيانات (my_context) وليس من مقارنة البريد في JavaScript.
    const { data, error } = await supabase.rpc('my_context')
    if (error) { console.error(error); setCtx({ is_admin: false, stores: [], requests: [] }); return }
    setCtx(data as MyContext)
  }, [])

  useEffect(() => {
    let mounted = true
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return
      setSession(data.session)
      if (data.session) await loadCtx()
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_evt, s) => {
      setSession(s)
      if (s) { setTimeout(() => { void loadCtx() }, 0) } else { setCtx(null) }
    })
    return () => { mounted = false; sub.subscription.unsubscribe() }
  }, [loadCtx])

  const activeStore = ctx?.stores.find((s) => s.id === activeId) ?? ctx?.stores[0] ?? null

  const value: AuthState = {
    session, ctx, loading, activeStore,
    setActiveStoreId: (id) => { setActiveId(id); try { localStorage.setItem('activeStore', id) } catch { /* ignore */ } },
    refresh: loadCtx,
    signOut: async () => { await supabase.auth.signOut(); setCtx(null) },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth(): AuthState {
  const v = useContext(Ctx)
  if (!v) throw new Error('AuthProvider missing')
  return v
}

export function can(store: StoreCtx | null, feature: string): boolean {
  return !!store && store.license?.valid === true && store.features.includes(feature)
}
