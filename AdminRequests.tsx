import { useCallback, useEffect, useState } from 'react'
import { supabase, friendlyError } from '../../lib/supabase'
import { useI18n } from '../../lib/i18n'
import { COUNTRIES, countryOf, type CountryCode } from '../../lib/countries'
import { Empty, Modal, TableSkeleton, useToast } from '../../components/ui'

interface Req {
  id: string; store_name: string; country: string | null; phone: string | null; city: string | null
  notes: string | null; status: 'pending' | 'approved' | 'rejected'; reject_reason: string | null
  created_at: string; user_email: string | null
}

export default function AdminRequests() {
  const { lang } = useI18n()
  const ar = lang === 'ar'
  const toast = useToast()
  const [rows, setRows] = useState<Req[] | null>(null)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending')
  const [sel, setSel] = useState<Req | null>(null)
  const [reject, setReject] = useState<Req | null>(null)
  const [reason, setReason] = useState('')
  // نموذج الموافقة: الأدمن يختار الدولة => العملة والضريبة والمنطقة الزمنية تُضبط تلقائيًا في قاعدة البيانات
  const [country, setCountry] = useState<CountryCode>('SA')
  const [plan, setPlan] = useState('basic')
  const [days, setDays] = useState(365)
  const [devices, setDevices] = useState(1)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_list_requests')
    if (error) { toast('error', friendlyError(error, lang)); setRows([]); return }
    setRows(data as Req[])
  }, [lang, toast])
  useEffect(() => { void load() }, [load])

  const openApprove = (r: Req) => { setSel(r); setCountry((r.country as CountryCode) === 'EG' ? 'EG' : 'SA'); setPlan('basic'); setDays(365); setDevices(1) }

  const approve = async () => {
    if (!sel || busy) return
    setBusy(true)
    const { error } = await supabase.rpc('admin_approve_request', { p_request: sel.id, p_country: country, p_plan: plan, p_days: days, p_devices: devices })
    setBusy(false)
    if (error) { toast('error', friendlyError(error, lang)); return }
    toast('success', ar ? 'تمت الموافقة وإنشاء المتجر' : 'Approved and store created')
    setSel(null); void load()
  }

  const doReject = async () => {
    if (!reject || busy) return
    setBusy(true)
    const { error } = await supabase.rpc('admin_reject_request', { p_request: reject.id, p_reason: reason || null })
    setBusy(false)
    if (error) { toast('error', friendlyError(error, lang)); return }
    toast('success', ar ? 'تم رفض الطلب' : 'Request rejected')
    setReject(null); setReason(''); void load()
  }

  const shown = (rows ?? []).filter((r) =>
    (filter === 'all' || r.status === filter) &&
    (!q || `${r.store_name} ${r.user_email ?? ''} ${r.phone ?? ''}`.toLowerCase().includes(q.toLowerCase())))

  const cc = countryOf(country)
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <input className="input max-w-xs" placeholder={ar ? 'بحث...' : 'Search...'} value={q} onChange={(e) => setQ(e.target.value)} />
        {(['pending', 'approved', 'rejected', 'all'] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={filter === f ? 'btn-primary' : 'btn-ghost'}>
            {f === 'pending' ? (ar ? 'قيد المراجعة' : 'Pending') : f === 'approved' ? (ar ? 'مقبولة' : 'Approved') : f === 'rejected' ? (ar ? 'مرفوضة' : 'Rejected') : (ar ? 'الكل' : 'All')}
          </button>
        ))}
      </div>
      <div className="card overflow-x-auto">
        {rows === null ? <TableSkeleton /> : shown.length === 0 ? <Empty text={ar ? 'لا توجد طلبات' : 'No requests'} /> : (
          <table className="w-full min-w-[640px]">
            <thead><tr><th className="th">{ar ? 'المتجر' : 'Store'}</th><th className="th">{ar ? 'الحساب' : 'Account'}</th><th className="th">{ar ? 'الدولة' : 'Country'}</th><th className="th">{ar ? 'الحالة' : 'Status'}</th><th className="th" /></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className="border-t border-slate-100 dark:border-white/10">
                  <td className="td"><b>{r.store_name}</b><div className="text-xs text-slate-400">{r.city} {r.phone}</div></td>
                  <td className="td" dir="ltr">{r.user_email}</td>
                  <td className="td">{r.country ? `${countryOf(r.country).flag} ${ar ? countryOf(r.country).nameAr : countryOf(r.country).nameEn}` : '—'}</td>
                  <td className="td"><span className={`badge ${r.status === 'pending' ? 'bg-amber-100 text-amber-700' : r.status === 'approved' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>{r.status}</span></td>
                  <td className="td whitespace-nowrap text-end">
                    {r.status === 'pending' && <>
                      <button className="btn-success !py-1.5" onClick={() => openApprove(r)}>{ar ? 'قبول' : 'Approve'}</button>{' '}
                      <button className="btn-danger !py-1.5" onClick={() => setReject(r)}>{ar ? 'رفض' : 'Reject'}</button>
                    </>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Modal open={!!sel} onClose={() => setSel(null)} title={ar ? 'الموافقة على المتجر' : 'Approve store'}>
        {sel && <div className="space-y-3">
          <div className="text-sm"><b>{sel.store_name}</b> · <span dir="ltr">{sel.user_email}</span></div>
          <div>
            <label className="label">{ar ? 'دولة المتجر (تحدد العملة والضريبة)' : 'Store country (sets currency & tax)'}</label>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(COUNTRIES) as CountryCode[]).map((c) => (
                <button key={c} type="button" onClick={() => setCountry(c)}
                  className={`rounded-xl border p-3 text-sm font-bold ${country === c ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-700/20' : 'border-slate-300 dark:border-white/15'}`}>
                  {COUNTRIES[c].flag} {ar ? COUNTRIES[c].nameAr : COUNTRIES[c].nameEn}
                </button>
              ))}
            </div>
            <p className="mt-2 rounded-lg bg-slate-50 p-2 text-xs dark:bg-white/5">
              {ar ? 'العملة' : 'Currency'}: <b>{cc.currency}</b> · {ar ? 'الضريبة' : 'VAT'}: <b>{cc.defaultTax}%</b> · {ar ? 'المنطقة الزمنية' : 'Timezone'}: <b>{cc.timezone}</b>
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div><label className="label">{ar ? 'الخطة' : 'Plan'}</label>
              <select className="input" value={plan} onChange={(e) => setPlan(e.target.value)}>
                <option value="basic">basic</option><option value="standard">standard</option><option value="premium">premium</option>
              </select></div>
            <div><label className="label">{ar ? 'المدة (يوم)' : 'Days'}</label><input type="number" min={1} className="input" value={days} onChange={(e) => setDays(Math.max(1, +e.target.value || 1))} /></div>
            <div><label className="label">{ar ? 'عدد الأجهزة' : 'Devices'}</label><input type="number" min={1} className="input" value={devices} onChange={(e) => setDevices(Math.max(1, +e.target.value || 1))} /></div>
          </div>
          <div className="flex justify-end gap-2">
            <button className="btn-ghost" onClick={() => setSel(null)}>{ar ? 'إلغاء' : 'Cancel'}</button>
            <button className="btn-success" disabled={busy} onClick={() => void approve()}>{busy ? '...' : (ar ? 'موافقة وإنشاء' : 'Approve & create')}</button>
          </div>
        </div>}
      </Modal>

      <Modal open={!!reject} onClose={() => setReject(null)} title={ar ? 'رفض الطلب' : 'Reject request'}>
        <textarea className="input mb-3" rows={3} maxLength={500} placeholder={ar ? 'سبب الرفض (اختياري)' : 'Reason (optional)'} value={reason} onChange={(e) => setReason(e.target.value)} />
        <div className="flex justify-end gap-2">
          <button className="btn-ghost" onClick={() => setReject(null)}>{ar ? 'إلغاء' : 'Cancel'}</button>
          <button className="btn-danger" disabled={busy} onClick={() => void doReject()}>{ar ? 'رفض' : 'Reject'}</button>
        </div>
      </Modal>
    </div>
  )
}
