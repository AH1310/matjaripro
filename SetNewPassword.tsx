import { useState, type FormEvent } from 'react'
import { supabase, friendlyError } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import { useToast } from '../components/ui'

export default function SetNewPassword({ onDone }: { onDone: () => void }) {
  const { lang } = useI18n()
  const toast = useToast()
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (pw.length < 8) { toast('error', lang === 'ar' ? 'كلمة المرور 8 أحرف على الأقل' : 'At least 8 characters'); return }
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password: pw })
    setBusy(false)
    if (error) { toast('error', friendlyError(error, lang)); return }
    toast('success', lang === 'ar' ? 'تم تغيير كلمة المرور' : 'Password updated')
    onDone()
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-4 p-6">
        <h1 className="text-lg font-extrabold">{lang === 'ar' ? 'كلمة مرور جديدة' : 'New password'}</h1>
        <input type="password" className="input" dir="ltr" autoComplete="new-password" required minLength={8}
          value={pw} onChange={(e) => setPw(e.target.value)} />
        <button className="btn-primary w-full" disabled={busy}>{lang === 'ar' ? 'حفظ' : 'Save'}</button>
      </form>
    </div>
  )
}
