import { Route, Routes } from 'react-router-dom'
import Shell from '../../components/Shell'
import { useI18n } from '../../lib/i18n'
import AdminDashboard from './AdminDashboard'
import AdminRequests from './AdminRequests'
import AdminStores from './AdminStores'
import AdminFeatures from './AdminFeatures'
import AdminAudit from './AdminAudit'

export default function AdminShell() {
  const { t } = useI18n()
  return (
    <Shell title={t('adminPanel')} nav={[
      { to: '/admin', label: t('dashboard'), icon: '📊', end: true },
      { to: '/admin/requests', label: t('requests'), icon: '📥' },
      { to: '/admin/stores', label: t('stores'), icon: '🏬' },
      { to: '/admin/features', label: t('features'), icon: '🧩' },
      { to: '/admin/audit', label: t('audit'), icon: '🧾' },
    ]}>
      <Routes>
        <Route index element={<AdminDashboard />} />
        <Route path="requests" element={<AdminRequests />} />
        <Route path="stores" element={<AdminStores />} />
        <Route path="features" element={<AdminFeatures />} />
        <Route path="audit" element={<AdminAudit />} />
      </Routes>
    </Shell>
  )
}
