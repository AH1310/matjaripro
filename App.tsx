import { lazy, Suspense, useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './lib/auth'
import { useI18n } from './lib/i18n'
import { supabase } from './lib/supabase'
import { Spinner } from './components/ui'
import Login from './pages/Login'
import SetNewPassword from './pages/SetNewPassword'

const RequestStore = lazy(() => import('./pages/RequestStore'))
const AdminShell = lazy(() => import('./pages/admin/AdminShell'))
const StoreShell = lazy(() => import('./pages/store/StoreShell'))

export default function App() {
  const { session, ctx, loading } = useAuth()
  const { t } = useI18n()
  const [recovery, setRecovery] = useState(false)

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((evt) => { if (evt === 'PASSWORD_RECOVERY') setRecovery(true) })
    return () => data.subscription.unsubscribe()
  }, [])

  if (loading) return <Spinner label={t('loading')} />
  if (recovery && session) return <SetNewPassword onDone={() => setRecovery(false)} />
  if (!session) return <Routes><Route path="*" element={<Login />} /></Routes>
  if (!ctx) return <Spinner label={t('loading')} />

  // التوجيه حسب الدور القادم من قاعدة البيانات. المستخدم العادي لا يرى أي مسار للإدارة.
  return (
    <Suspense fallback={<Spinner label={t('loading')} />}>
      {ctx.is_admin ? (
        <Routes>
          <Route path="/admin/*" element={<AdminShell />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      ) : ctx.stores.length === 0 ? (
        <RequestStore />
      ) : (
        <Routes>
          <Route path="/app/*" element={<StoreShell />} />
          <Route path="*" element={<Navigate to="/app" replace />} />
        </Routes>
      )}
    </Suspense>
  )
}
