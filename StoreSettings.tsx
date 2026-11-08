import { useEffect, useState } from 'react'
import { useAuth } from '../../lib/auth'
import { useI18n } from '../../lib/i18n'
import { countryOf } from '../../lib/countries'
import { supabase, friendlyError } from '../../lib/supabase'
import { useToast } from '../../components/ui'

export default function StoreSettings() {
  const { t, lang } = useI18n()
  const ar = lang === 'ar'
  const { activeStore: s, refresh } = useAuth()
  const toast = useToast()
  const [name, setName] = useState(s?.name ?? '')
  const [phone, setPhone] = useState(s?.phone ?? '')
  const [wa, setWa] = useState(s?.whatsapp ?? '')
  const [addr, setAddr] = useState(s?.address ?? '')
  const [taxOn, setTaxOn] = useState(s?.tax_enabled ?? false)
  const [taxRate, setTaxRate] = useState(String(s?.tax_rate ?? 0))
  const [neg, setNeg] = useState(s?.allow_negative_stock ?? false)
  const [policy, setPolicy] = useState('')
  const [busy, setBusy] = useState(false)
  const sid = s?.id
  useEffect(() => {
    if (!sid) return
    supabase.from('stores').select('returns_policy').eq('id', sid).single().then(({ data }) => setPolicy((data as { returns_policy: string | null } | null)?.returns_policy ?? ''))
  }, [sid])
  if (!s) return null
  const c = countryOf(s.country)

  const save = async () => {
    if (busy) return
    setBusy(true)
    const { error } = await supabase.rpc('update_store_settings', {
      p_store: s.id, p_name: name, p_phone: phone, p_whatsapp: wa, p_address: addr,
      p_tax_enabled: taxOn, p_tax_rate: Math.min(100, Math.max(0, Number(taxRate) || 0)), p_allow_negative_stock: neg, p_returns_policy: policy,
    })
    setBusy(false)
    if (error) { toast('error', friendlyError(error, lang)); return }
    toast('success', ar ? 'تم حفظ الإعدادات' : 'Settings saved'); await refresh()
  }

  return (
    <div className="card mx-auto max-w-xl space-y-3 p-4">
      <h2 className="font-extrabold">{t('settings')}</h2>
      <div className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-white/5">
        {c.flag} {ar ? c.nameAr : c.nameEn} · {ar ? 'العملة' : 'Currency'}: <b>{s.currency}</b> · {s.timezone}
        <div className="text-xs text-slate-400">{ar ? 'الدولة والعملة تحددهما الإدارة ولا تتغير من هنا.' : 'Country and currency are set by the admin.'}</div>
      </div>
      <div><label className="label">{t('storeName')}</label><input className="input" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} /></div>
      <div className="grid grid-cols-2 gap-2">
        <div><label className="label">{t('phone')}</label><input className="input" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
        <div><label className="label">WhatsApp</label><input className="input" dir="ltr" value={wa} onChange={(e) => setWa(e.target.value)} /></div>
      </div>
      <div><label className="label">{ar ? 'العنوان' : 'Address'}</label><input className="input" maxLength={300} value={addr} onChange={(e) => setAddr(e.target.value)} /></div>
      <div className="grid grid-cols-2 items-end gap-2">
        <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="h-5 w-5" checked={taxOn} onChange={(e) => setTaxOn(e.target.checked)} />{ar ? c.taxNameAr : c.taxNameEn}</label>
        <div><label className="label">{ar ? 'النسبة %' : 'Rate %'}</label><input className="input" type="number" min={0} max={100} step="any" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} /></div>
      </div>
      <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="h-5 w-5" checked={neg} onChange={(e) => setNeg(e.target.checked)} />{ar ? 'السماح بالبيع بأكبر من المخزون المتاح' : 'Allow selling beyond available stock'}</label>
      <div><label className="label">{ar ? 'سياسة المرتجعات' : 'Returns policy'}</label><textarea className="input" rows={2} maxLength={1000} value={policy} onChange={(e) => setPolicy(e.target.value)} /></div>
      <button className="btn-primary w-full" disabled={busy} onClick={() => void save()}>{t('save')}</button>
    </div>
  )
}
