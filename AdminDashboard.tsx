import { useEffect, useState } from 'react'
import { supabase, friendlyError } from '../../lib/supabase'
import { useI18n } from '../../lib/i18n'
import { money } from '../../lib/countries'
import { Spinner, StatCard, useToast } from '../../components/ui'

interface Stats {
  stores_total: number; stores_active: number; stores_sa: number; stores_eg: number
  requests_pending: number; licenses_active: number; licenses_expiring_30d: number; users_total: number
  sales_by_currency: { currency: string; count: number; total: number }[]
}

export default function AdminDashboard() {
  const { lang } = useI18n()
  const toast = useToast()
  const [s, setS] = useState<Stats | null>(null)

  useEffect(() => {
    supabase.rpc('admin_stats').then(({ data, error }) => {
      if (error) toast('error', friendlyError(error, lang)); else setS(data as Stats)
    })
  }, [lang, toast])

  if (!s) return <Spinner />
  const ar = lang === 'ar'
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={ar ? 'إجمالي المتاجر' : 'Stores'} value={s.stores_total} hint={`${ar ? 'نشطة' : 'active'}: ${s.stores_active}`} />
        <StatCard label={ar ? 'طلبات بانتظار المراجعة' : 'Pending requests'} value={s.requests_pending} />
        <StatCard label={ar ? 'تراخيص فعّالة' : 'Active licenses'} value={s.licenses_active} hint={`${ar ? 'تنتهي خلال 30 يومًا' : 'expiring in 30d'}: ${s.licenses_expiring_30d}`} />
        <StatCard label={ar ? 'المستخدمون' : 'Users'} value={s.users_total} />
        <StatCard label={`🇸🇦 ${ar ? 'متاجر السعودية' : 'Saudi stores'}`} value={s.stores_sa} />
        <StatCard label={`🇪🇬 ${ar ? 'متاجر مصر' : 'Egypt stores'}`} value={s.stores_eg} />
      </div>
      <div className="card p-4">
        <h2 className="mb-2 font-extrabold">{ar ? 'المبيعات (كل عملة على حدة)' : 'Sales (per currency)'}</h2>
        {s.sales_by_currency.length === 0 && <p className="text-sm text-slate-400">{ar ? 'لا مبيعات بعد' : 'No sales yet'}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          {s.sales_by_currency.map((c) => (
            <StatCard key={c.currency} label={`${c.currency} · ${c.count} ${ar ? 'فاتورة' : 'sales'}`} value={money(c.total, c.currency, lang)} />
          ))}
        </div>
      </div>
    </div>
  )
}
