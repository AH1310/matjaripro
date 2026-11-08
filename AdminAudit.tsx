import { useEffect, useState } from 'react'
import { supabase, friendlyError } from '../../lib/supabase'
import { useI18n } from '../../lib/i18n'
import { Empty, TableSkeleton, useToast } from '../../components/ui'

interface Row { id: string; action: string; entity: string | null; entity_id: string | null; details: unknown; created_at: string; actor_email: string | null }

export default function AdminAudit() {
  const { lang } = useI18n()
  const toast = useToast()
  const [rows, setRows] = useState<Row[] | null>(null)
  const [q, setQ] = useState('')

  useEffect(() => {
    supabase.rpc('admin_list_audit', { p_limit: 200 }).then(({ data, error }) => {
      if (error) toast('error', friendlyError(error, lang))
      setRows((data as Row[]) ?? [])
    })
  }, [lang, toast])

  const shown = (rows ?? []).filter((r) => !q || `${r.action} ${r.actor_email ?? ''} ${r.entity ?? ''}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="space-y-3">
      <input className="input max-w-xs" placeholder={lang === 'ar' ? 'بحث...' : 'Search...'} value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="card overflow-x-auto">
        {rows === null ? <TableSkeleton /> : shown.length === 0 ? <Empty text={lang === 'ar' ? 'لا توجد سجلات' : 'No records'} /> : (
          <table className="w-full min-w-[640px]">
            <thead><tr><th className="th">{lang === 'ar' ? 'الوقت' : 'Time'}</th><th className="th">{lang === 'ar' ? 'المنفّذ' : 'Actor'}</th><th className="th">{lang === 'ar' ? 'العملية' : 'Action'}</th><th className="th">{lang === 'ar' ? 'تفاصيل' : 'Details'}</th></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className="border-t border-slate-100 dark:border-white/10">
                  <td className="td whitespace-nowrap text-xs" dir="ltr">{new Date(r.created_at).toLocaleString('en-GB')}</td>
                  <td className="td text-xs" dir="ltr">{r.actor_email ?? '—'}</td>
                  <td className="td font-bold">{r.action}</td>
                  <td className="td max-w-xs truncate text-xs text-slate-400" dir="ltr">{r.details ? JSON.stringify(r.details) : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
