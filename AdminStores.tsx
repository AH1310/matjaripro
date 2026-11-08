import { useCallback, useEffect, useState } from 'react'
import { supabase, friendlyError } from '../../lib/supabase'
import { useI18n } from '../../lib/i18n'
import { COUNTRIES, countryOf, type CountryCode } from '../../lib/countries'
import { ConfirmModal, Empty, Modal, TableSkeleton, useToast } from '../../components/ui'

interface License { id: string; plan: string; status: string; expires_at: string | null; max_devices: number; devices_used: number }
interface StoreRow {
  id: string; name: string; country: string | null; currency: string | null; is_active: boolean
  created_at: string; owner_email: string | null; license: License | null; overrides: Record<string, boolean>
}
interface Feature { key: string; label_ar: string; label_en: string; enabled_globally: boolean }

const toLocalInput = (iso: string | null) => (iso ? new Date(iso).toISOString().slice(0, 10) : '')

export default function AdminStores() {
  const { lang } = useI18n()
  const ar = lang === 'ar'
  const toast = useToast()
  const [rows, setRows] = useState<StoreRow[] | null>(null)
  const [features, setFeatures] = useState<Feature[]>([])
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<StoreRow | null>(null)
  const [confirmToggle, setConfirmToggle] = useState<StoreRow | null>(null)
  const [busy, setBusy] = useState(false)
  // نموذج الترخيص
  const [plan, setPlan] = useState('basic')
  const [status, setStatus] = useState('active')
  const [expires, setExpires] = useState('')
  const [devs, setDevs] = useState(1)
  const [renewDays, setRenewDays] = useState(30)
  const [newCountry, setNewCountry] = useState<CountryCode>('SA')
  // إنشاء متجر مباشر
  const [createOpen, setCreateOpen] = useState(false)
  const [cEmail, setCEmail] = useState('')
  const [cName, setCName] = useState('')
  const [cCountry, setCCountry] = useState<CountryCode>('SA')
  const [cPlan, setCPlan] = useState('basic')
  const [cDays, setCDays] = useState(365)
  const [cDevs, setCDevs] = useState(1)

  const load = useCallback(async () => {
    const [s, f] = await Promise.all([
      supabase.rpc('admin_list_stores'),
      supabase.from('features').select('key,label_ar,label_en,enabled_globally').order('sort_order'),
    ])
    if (s.error) toast('error', friendlyError(s.error, lang))
    setRows((s.data as StoreRow[]) ?? [])
    setFeatures((f.data as Feature[]) ?? [])
  }, [lang, toast])
  useEffect(() => { void load() }, [load])

  const openEdit = (r: StoreRow) => {
    setEdit(r)
    setPlan(r.license?.plan ?? 'basic'); setStatus(r.license?.status ?? 'active')
    setExpires(toLocalInput(r.license?.expires_at ?? null)); setDevs(r.license?.max_devices ?? 1)
    setNewCountry((r.country as CountryCode) === 'EG' ? 'EG' : 'SA')
  }

  const run = async (fn: () => PromiseLike<{ error: unknown }>, okMsg: string, close = false) => {
    if (busy) return
    setBusy(true)
    const { error } = await fn()
    setBusy(false)
    if (error) { toast('error', friendlyError(error, lang)); return }
    toast('success', okMsg)
    await load()
    if (close) setEdit(null)
    else if (edit) { /* إبقاء النافذة مفتوحة مع تحديث البيانات */ setEdit((cur) => cur) }
  }

  // إبقاء نسخة النافذة محدثة بعد إعادة التحميل
  const current = edit ? rows?.find((r) => r.id === edit.id) ?? edit : null

  const shown = (rows ?? []).filter((r) => !q || `${r.name} ${r.owner_email ?? ''}`.toLowerCase().includes(q.toLowerCase()))
  const expired = (l: License | null) => !!l?.expires_at && new Date(l.expires_at) < new Date()

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input className="input max-w-xs" placeholder={ar ? 'بحث بالاسم أو البريد...' : 'Search...'} value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn-primary ms-auto" onClick={() => setCreateOpen(true)}>＋ {ar ? 'إنشاء متجر لحساب' : 'Create store for account'}</button>
      </div>

      <div className="card overflow-x-auto">
        {rows === null ? <TableSkeleton /> : shown.length === 0 ? <Empty text={ar ? 'لا توجد متاجر' : 'No stores'} /> : (
          <table className="w-full min-w-[720px]">
            <thead><tr><th className="th">{ar ? 'المتجر' : 'Store'}</th><th className="th">{ar ? 'المالك' : 'Owner'}</th><th className="th">{ar ? 'الدولة/العملة' : 'Country'}</th><th className="th">{ar ? 'الترخيص' : 'License'}</th><th className="th">{ar ? 'الحالة' : 'Status'}</th><th className="th" /></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className="border-t border-slate-100 dark:border-white/10">
                  <td className="td font-bold">{r.name}</td>
                  <td className="td" dir="ltr">{r.owner_email ?? '—'}</td>
                  <td className="td">{r.country ? `${countryOf(r.country).flag} ${r.currency}` : '—'}</td>
                  <td className="td text-xs">
                    {r.license ? <>
                      <b>{r.license.plan}</b> · {r.license.devices_used}/{r.license.max_devices} {ar ? 'جهاز' : 'dev'}
                      <div className={expired(r.license) ? 'text-red-500' : 'text-slate-400'}>{r.license.expires_at ? new Date(r.license.expires_at).toLocaleDateString('en-GB') : '∞'}</div>
                    </> : '—'}
                  </td>
                  <td className="td"><span className={`badge ${r.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>{r.is_active ? (ar ? 'نشط' : 'Active') : (ar ? 'موقوف' : 'Suspended')}</span></td>
                  <td className="td whitespace-nowrap text-end">
                    <button className="btn-ghost !py-1.5" onClick={() => openEdit(r)}>{ar ? 'إدارة' : 'Manage'}</button>{' '}
                    <button className={r.is_active ? 'btn-danger !py-1.5' : 'btn-success !py-1.5'} onClick={() => setConfirmToggle(r)}>{r.is_active ? (ar ? 'إيقاف' : 'Suspend') : (ar ? 'تفعيل' : 'Activate')}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <ConfirmModal open={!!confirmToggle} danger={!!confirmToggle?.is_active}
        title={ar ? 'تأكيد' : 'Confirm'} message={confirmToggle?.is_active ? (ar ? `إيقاف متجر "${confirmToggle?.name}"؟` : `Suspend "${confirmToggle?.name}"?`) : (ar ? `تفعيل متجر "${confirmToggle?.name}"؟` : `Activate "${confirmToggle?.name}"?`)}
        onClose={() => setConfirmToggle(null)}
        onConfirm={() => run(() => supabase.rpc('admin_set_store_active', { p_store: confirmToggle!.id, p_active: !confirmToggle!.is_active }), ar ? 'تم التحديث' : 'Updated')} />

      {/* إدارة متجر: الدولة، الترخيص، التجديد، المميزات */}
      <Modal open={!!current} onClose={() => setEdit(null)} title={current?.name ?? ''} wide>
        {current && <div className="space-y-5">
          <section className="space-y-2">
            <h3 className="font-extrabold">{ar ? 'الدولة والعملة' : 'Country & currency'}</h3>
            <div className="flex flex-wrap items-center gap-2">
              {(Object.keys(COUNTRIES) as CountryCode[]).map((c) => (
                <button key={c} onClick={() => setNewCountry(c)} className={newCountry === c ? 'btn-primary' : 'btn-ghost'}>{COUNTRIES[c].flag} {ar ? COUNTRIES[c].nameAr : COUNTRIES[c].nameEn} ({COUNTRIES[c].currency})</button>
              ))}
              <button className="btn-warn" disabled={busy || newCountry === current.country}
                onClick={() => void run(() => supabase.rpc('admin_set_store_country', { p_store: current.id, p_country: newCountry }), ar ? 'تم تغيير الدولة' : 'Country changed')}>
                {ar ? 'تطبيق' : 'Apply'}
              </button>
            </div>
            <p className="text-xs text-slate-400">{ar ? 'التغيير مسموح فقط قبل وجود أي مبيعات، حتى لا تختلط العملات.' : 'Allowed only before any sales exist, to avoid mixed currencies.'}</p>
          </section>

          <section className="space-y-2">
            <h3 className="font-extrabold">{ar ? 'الترخيص' : 'License'}</h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div><label className="label">{ar ? 'الخطة' : 'Plan'}</label>
                <select className="input" value={plan} onChange={(e) => setPlan(e.target.value)}><option>basic</option><option>standard</option><option>premium</option></select></div>
              <div><label className="label">{ar ? 'الحالة' : 'Status'}</label>
                <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}><option value="active">active</option><option value="suspended">suspended</option></select></div>
              <div><label className="label">{ar ? 'تاريخ الانتهاء' : 'Expires'}</label><input type="date" className="input" value={expires} onChange={(e) => setExpires(e.target.value)} /></div>
              <div><label className="label">{ar ? 'عدد الأجهزة' : 'Max devices'}</label><input type="number" min={1} className="input" value={devs} onChange={(e) => setDevs(Math.max(1, +e.target.value || 1))} /></div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button className="btn-primary" disabled={busy}
                onClick={() => void run(() => supabase.rpc('admin_upsert_license', { p_store: current.id, p_plan: plan, p_status: status, p_expires: expires ? new Date(expires + 'T23:59:59').toISOString() : null, p_max_devices: devs }), ar ? 'تم حفظ الترخيص' : 'License saved')}>
                {ar ? 'حفظ الترخيص' : 'Save license'}
              </button>
              <span className="mx-2 text-slate-300">|</span>
              <input type="number" min={1} className="input !w-24" value={renewDays} onChange={(e) => setRenewDays(Math.max(1, +e.target.value || 1))} />
              <button className="btn-success" disabled={busy}
                onClick={() => void run(() => supabase.rpc('admin_renew_license', { p_store: current.id, p_days: renewDays }), ar ? 'تم التجديد' : 'Renewed')}>
                {ar ? 'تجديد (يوم)' : 'Renew (days)'}
              </button>
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="font-extrabold">{ar ? 'مميزات هذا المتجر' : 'Store features'}</h3>
            <p className="text-xs text-slate-400">{ar ? '«حسب الخطة» = يتبع خطة الترخيص. «تشغيل/إيقاف» = تخصيص لهذا المتجر فقط.' : '“Plan” follows the license plan. On/Off overrides for this store only.'}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {features.map((f) => {
                const ov = current.overrides[f.key]
                const val = ov === undefined ? 'plan' : ov ? 'on' : 'off'
                return (
                  <div key={f.key} className="flex items-center justify-between rounded-xl border border-slate-200 p-2 text-sm dark:border-white/10">
                    <span>{ar ? f.label_ar : f.label_en}{!f.enabled_globally && <span className="ms-1 text-xs text-red-500">({ar ? 'معطّلة عامًا' : 'global off'})</span>}</span>
                    <select className="input !w-28 !py-1" value={val} disabled={busy}
                      onChange={(e) => {
                        const v = e.target.value
                        void run(() => supabase.rpc('admin_set_store_feature', { p_store: current.id, p_key: f.key, p_enabled: v === 'plan' ? null : v === 'on' }), ar ? 'تم التحديث' : 'Updated')
                      }}>
                      <option value="plan">{ar ? 'حسب الخطة' : 'Plan'}</option><option value="on">{ar ? 'تشغيل' : 'On'}</option><option value="off">{ar ? 'إيقاف' : 'Off'}</option>
                    </select>
                  </div>
                )
              })}
            </div>
          </section>
        </div>}
      </Modal>

      {/* إنشاء متجر مباشرة لحساب مسجّل مسبقًا */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title={ar ? 'إنشاء متجر لحساب مسجّل' : 'Create store for registered account'}>
        <div className="space-y-3">
          <div><label className="label">{ar ? 'بريد صاحب الحساب (مسجّل مسبقًا)' : 'Account email (already registered)'}</label><input className="input" dir="ltr" type="email" value={cEmail} onChange={(e) => setCEmail(e.target.value)} /></div>
          <div><label className="label">{ar ? 'اسم المتجر' : 'Store name'}</label><input className="input" maxLength={120} value={cName} onChange={(e) => setCName(e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(COUNTRIES) as CountryCode[]).map((c) => (
              <button key={c} type="button" onClick={() => setCCountry(c)} className={`rounded-xl border p-3 text-sm font-bold ${cCountry === c ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-700/20' : 'border-slate-300 dark:border-white/15'}`}>
                {COUNTRIES[c].flag} {ar ? COUNTRIES[c].nameAr : COUNTRIES[c].nameEn} · {COUNTRIES[c].currency}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <select className="input" value={cPlan} onChange={(e) => setCPlan(e.target.value)}><option>basic</option><option>standard</option><option>premium</option></select>
            <input type="number" min={1} className="input" value={cDays} onChange={(e) => setCDays(Math.max(1, +e.target.value || 1))} />
            <input type="number" min={1} className="input" value={cDevs} onChange={(e) => setCDevs(Math.max(1, +e.target.value || 1))} />
          </div>
          <div className="flex justify-end gap-2">
            <button className="btn-ghost" onClick={() => setCreateOpen(false)}>{ar ? 'إلغاء' : 'Cancel'}</button>
            <button className="btn-primary" disabled={busy || !cEmail || !cName}
              onClick={async () => {
                setBusy(true)
                const { error } = await supabase.rpc('admin_create_store_for_email', { p_email: cEmail, p_name: cName, p_country: cCountry, p_plan: cPlan, p_days: cDays, p_devices: cDevs })
                setBusy(false)
                if (error) { toast('error', friendlyError(error, lang)); return }
                toast('success', ar ? 'تم إنشاء المتجر' : 'Store created'); setCreateOpen(false); setCEmail(''); setCName(''); void load()
              }}>{ar ? 'إنشاء' : 'Create'}</button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
