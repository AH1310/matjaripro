import { useState, type FormEvent } from 'react'
import { supabase, friendlyError } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { COUNTRIES, type CountryCode } from '../lib/countries'
import { Footer, LangToggle, ThemeToggle, useToast } from '../components/ui'

export default function RequestStore() {
  const { t, lang } = useI18n()
  const { ctx, session, refresh, signOut } = useAuth()
  const toast = useToast()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [city, setCity] = useState('')
  const [notes, setNotes] = useState('')
  const [country, setCountry] = useState<CountryCode>('SA')
  const [busy, setBusy] = useState(false)

  const pending = ctx?.requests.find((r) => r.status === 'pending')
  const last = ctx?.requests[0]

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy || !session) return
    setBusy(true)
    const { error } = await supabase.from('store_requests').insert({
      user_id: session.user.id, store_name: name.trim().slice(0, 120), phone: phone.trim().slice(0, 30),
      city: city.trim().slice(0, 80), notes: notes.trim().slice(0, 500), country, status: 'pending',
    })
    setBusy(false)
    if (error) { toast('error', friendlyError(error, lang)); return }
    toast('success', lang === 'ar' ? 'تم إرسال طلبك' : 'Request submitted')
    await refresh()
  }

  const statusLabel = (s: string) => s === 'pending' ? t('requestPending') : s === 'approved' ? t('requestApproved') : t('requestRejected')

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center justify-between bg-navy-900 p-3 text-white">
        <div className="flex items-center gap-2"><img src={`${import.meta.env.BASE_URL}icons/favicon-64.png`} alt="" className="h-8 w-8 rounded-lg" /><b>{t('appName')}</b></div>
        <div className="flex items-center gap-2"><LangToggle /><ThemeToggle /><button className="btn-ghost !py-1.5" onClick={() => void signOut()}>{t('logout')}</button></div>
      </header>
      <main className="mx-auto w-full max-w-lg flex-1 space-y-4 p-4">
        <p className="text-sm text-slate-500">{t('waitingAdmin')}</p>

        {(ctx?.requests.length ?? 0) > 0 && (
          <div className="card space-y-2 p-4">
            <h2 className="font-extrabold">{t('myRequests')}</h2>
            {ctx!.requests.map((r) => (
              <div key={r.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-sm dark:border-white/10">
                <div>
                  <div className="font-bold">{r.store_name}</div>
                  {r.reject_reason && <div className="text-xs text-red-500">{r.reject_reason}</div>}
                </div>
                <span className={`badge ${r.status === 'pending' ? 'bg-amber-100 text-amber-700' : r.status === 'approved' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                  {statusLabel(r.status)}
                </span>
              </div>
            ))}
          </div>
        )}

        {!pending && (
          <form onSubmit={submit} className="card space-y-3 p-4">
            <h2 className="font-extrabold">{t('requestStoreTitle')}</h2>
            {last?.status === 'rejected' && <p className="text-xs text-slate-500">{lang === 'ar' ? 'يمكنك تقديم طلب جديد.' : 'You can submit a new request.'}</p>}
            <div><label className="label">{t('storeName')}</label><input className="input" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div>
              <label className="label">{t('country')}</label>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(COUNTRIES) as CountryCode[]).map((c) => (
                  <button type="button" key={c} onClick={() => setCountry(c)}
                    className={`rounded-xl border p-3 text-sm font-bold ${country === c ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-700/20' : 'border-slate-300 dark:border-white/15'}`}>
                    {COUNTRIES[c].flag} {lang === 'ar' ? COUNTRIES[c].nameAr : COUNTRIES[c].nameEn}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><label className="label">{t('phone')}</label><input className="input" dir="ltr" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
              <div><label className="label">{t('city')}</label><input className="input" value={city} onChange={(e) => setCity(e.target.value)} /></div>
            </div>
            <div><label className="label">{t('notes')}</label><textarea className="input" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
            <button className="btn-primary w-full" disabled={busy}>{busy ? t('loading') : t('sendRequest')}</button>
          </form>
        )}
        <button className="btn-ghost w-full" onClick={() => void refresh()}>↻ {lang === 'ar' ? 'تحديث الحالة' : 'Refresh status'}</button>
      </main>
      <Footer />
    </div>
  )
}
