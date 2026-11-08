import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { can, useAuth } from '../../lib/auth'
import { useI18n } from '../../lib/i18n'
import { money, countryOf } from '../../lib/countries'
import { supabase } from '../../lib/supabase'
import { StatCard } from '../../components/ui'

export default function StoreHome() {
  const { lang, t } = useI18n()
  const { activeStore: store } = useAuth()
  const ar = lang === 'ar'
  const [today, setToday] = useState<{ count: number; total: number } | null>(null)
  const [low, setLow] = useState<number | null>(null)

  useEffect(() => {
    if (!store) return
    const start = new Date(); start.setHours(0, 0, 0, 0)
    supabase.from('sales').select('total').eq('store_id', store.id).eq('status', 'completed').gte('created_at', start.toISOString())
      .then(({ data }) => setToday({ count: data?.length ?? 0, total: (data ?? []).reduce((a, r) => a + Number(r.total), 0) }))
    if (store.role !== 'cashier') {
      supabase.from('products').select('stock,min_stock').eq('store_id', store.id).eq('is_active', true).limit(2000)
        .then(({ data }) => setLow((data ?? []).filter((p) => Number(p.stock) <= Number(p.min_stock)).length))
    }
  }, [store])

  if (!store) return null
  const c = countryOf(store.country)
  const exp = store.license?.expires_at ? new Date(store.license.expires_at) : null
  const daysLeft = exp ? Math.ceil((exp.getTime() - Date.now()) / 86400000) : null

  return (
    <div className="space-y-4">
      {daysLeft !== null && daysLeft <= 14 && daysLeft > 0 && (
        <div className="rounded-xl bg-amber-100 p-3 text-sm font-bold text-amber-800">
          {ar ? `ينتهي الترخيص خلال ${daysLeft} يومًا. تواصل مع الإدارة للتجديد.` : `License expires in ${daysLeft} days.`}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={ar ? 'مبيعات اليوم' : "Today's sales"} value={today ? money(today.total, store.currency, lang) : '…'} hint={today ? `${today.count} ${ar ? 'فاتورة' : 'invoices'}` : undefined} />
        {low !== null && <StatCard label={t('lowStock')} value={low} />}
        <StatCard label={ar ? 'الدولة / العملة' : 'Country / currency'} value={`${c.flag} ${store.currency}`} hint={`${ar ? c.taxNameAr : c.taxNameEn}: ${store.tax_enabled ? store.tax_rate + '%' : '—'}`} />
        <StatCard label={ar ? 'الخطة' : 'Plan'} value={store.license?.plan ?? '—'} hint={exp ? exp.toLocaleDateString('en-GB') : undefined} />
      </div>
      {can(store, 'cashier') && (
        <Link to="/app/pos" className="btn-success w-full !py-4 text-lg sm:w-auto">🛒 {t('pos')}</Link>
      )}
    </div>
  )
}
