import { useState, type FormEvent } from 'react'
import { supabase, friendlyError } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import { Footer, LangToggle, ThemeToggle, useToast } from '../components/ui'

type Mode = 'login' | 'signup' | 'forgot'

const authRedirectUrl = new URL(import.meta.env.BASE_URL, window.location.origin).href

export default function Login() {
  const { t, lang } = useI18n()
  const toast = useToast()
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw error
      } else if (mode === 'signup') {
        if (password.length < 8) { toast('error', lang === 'ar' ? 'كلمة المرور 8 أحرف على الأقل' : 'Password must be at least 8 characters'); return }
        const { error } = await supabase.auth.signUp({
          email: email.trim(), password, options: { emailRedirectTo: authRedirectUrl },
        })
        if (error) throw error
        toast('success', t('confirmEmailSent'))
        setMode('login')
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: authRedirectUrl })
        if (error) throw error
        toast('success', t('resetSent'))
        setMode('login')
      }
    } catch (err) {
      toast('error', friendlyError(err, lang))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800">
      <div className="flex justify-end gap-2 p-3"><LangToggle /><ThemeToggle /></div>
      <main className="flex flex-1 items-center justify-center p-4">
        <form onSubmit={submit} className="card w-full max-w-sm space-y-4 p-6">
          <div className="text-center">
            <img src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" className="mx-auto h-24 w-24 rounded-2xl" />
            <h1 className="mt-3 text-2xl font-extrabold">{t('appName')}</h1>
            <p className="text-xs text-slate-500">Matjari Pro</p>
          </div>
          <div>
            <label className="label" htmlFor="email">{t('email')}</label>
            <input id="email" type="email" required autoComplete="email" className="input" dir="ltr"
              value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          {mode !== 'forgot' && (
            <div>
              <label className="label" htmlFor="pw">{t('password')}</label>
              <input id="pw" type="password" required minLength={mode === 'signup' ? 8 : 1}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'} className="input" dir="ltr"
                value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
          )}
          <button className="btn-primary w-full" disabled={busy}>
            {busy ? t('loading') : mode === 'login' ? t('login') : mode === 'signup' ? t('signup') : t('sendReset')}
          </button>
          <div className="flex flex-col items-center gap-1 text-xs">
            {mode === 'login' && <>
              <button type="button" className="text-brand-600 hover:underline" onClick={() => setMode('forgot')}>{t('forgot')}</button>
              <button type="button" className="text-brand-600 hover:underline" onClick={() => setMode('signup')}>{t('noAccount')}</button>
            </>}
            {mode !== 'login' && <button type="button" className="text-brand-600 hover:underline" onClick={() => setMode('login')}>{t('haveAccount')}</button>}
          </div>
        </form>
      </main>
      <div className="text-slate-300"><Footer /></div>
    </div>
  )
}
