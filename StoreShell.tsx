import { useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import Shell from '../../components/Shell'
import { can, useAuth } from '../../lib/auth'
import { useI18n } from '../../lib/i18n'
import { countryOf } from '../../lib/countries'
import { supabase, friendlyError } from '../../lib/supabase'
import { Spinner } from '../../components/ui'
import StoreHome from './StoreHome'
import POS from './POS'
import Products from './Products'
import Invoices from './Invoices'
import StoreSettings from './StoreSettings'

/** معرّف عشوائي يُحفظ في المتصفح. ليس بصمة جهاز مضمونة: مسح بيانات المتصفح ينشئ جهازًا جديدًا. */
function getDeviceId(): string {
  try {
    let id = localStorage.getItem('device_id')
    if (!id || id.length < 16) { id = crypto.randomUUID(); localStorage.setItem('device_id', id) }
    return id
  } catch { return crypto.randomUUID() }
}

export default function StoreShell() {
  const { t, lang } = useI18n()
  const { ctx, activeStore: store, setActiveStoreId } = useAuth()
  const [deviceState, setDeviceState] = useState<'checking' | 'ok' | string>('checking')

  useEffect(() => {
    if (!store) return
    if (!store.license?.valid) { setDeviceState('ok'); return } // الشاشة تعرض رسالة انتهاء الترخيص
    setDeviceState('checking')
    const label = `${navigator.platform || 'web'} · ${navigator.userAgent.slice(0, 40)}`
    supabase.rpc('register_device', { p_store: store.id, p_device_id: getDeviceId(), p_label: label }).then(({ error }) => {
      setDeviceState(error ? friendlyError(error, lang) : 'ok')
    })
  }, [store, lang])

  if (!store) return <Spinner />
  const c = countryOf(store.country)

  const nav = [
    { to: '/app', label: t('home'), icon: '🏠', end: true },
    ...(can(store, 'cashier') ? [{ to: '/app/pos', label: t('pos'), icon: '🛒' }] : []),
    ...(can(store, 'invoices') ? [{ to: '/app/invoices', label: t('invoices'), icon: '🧾' }] : []),
    ...(can(store, 'products') && store.role !== 'cashier' ? [{ to: '/app/products', label: t('products'), icon: '📦' }] : []),
    ...(store.role === 'owner' ? [{ to: '/app/settings', label: t('settings'), icon: '⚙️' }] : []),
  ]

  const blocked = !store.license?.valid ? t('licenseExpired') : deviceState !== 'ok' && deviceState !== 'checking' ? deviceState : null

  return (
    <Shell nav={nav} title={`${store.name} · ${c.flag} ${store.currency}`}
      topExtra={(ctx?.stores.length ?? 0) > 1 ? (
        <select className="rounded-lg bg-white/20 px-2 py-1 text-xs" value={store.id} onChange={(e) => setActiveStoreId(e.target.value)}>
          {ctx!.stores.map((s) => <option key={s.id} value={s.id} className="text-black">{s.name}</option>)}
        </select>) : null}>
      {deviceState === 'checking' ? <Spinner label={t('loading')} /> : blocked ? (
        <div className="card mx-auto max-w-md p-6 text-center">
          <div className="mb-2 text-4xl">⛔</div>
          <p className="font-bold">{blocked}</p>
        </div>
      ) : (
        <Routes>
          <Route index element={<StoreHome />} />
          <Route path="pos" element={can(store, 'cashier') ? <POS /> : <Off />} />
          <Route path="invoices" element={can(store, 'invoices') ? <Invoices /> : <Off />} />
          <Route path="products" element={can(store, 'products') && store.role !== 'cashier' ? <Products /> : <Off />} />
          <Route path="settings" element={store.role === 'owner' ? <StoreSettings /> : <Off />} />
          <Route path="*" element={<Navigate to="/app" replace />} />
        </Routes>
      )}
    </Shell>
  )
}

function Off() {
  const { t } = useI18n()
  return <div className="card mx-auto max-w-md p-6 text-center text-sm">{t('featureOff')}</div>
}
