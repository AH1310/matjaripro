import { useCallback, useEffect, useState } from 'react'
import { supabase, friendlyError } from '../../lib/supabase'
import { useI18n } from '../../lib/i18n'
import { Spinner, useToast } from '../../components/ui'

interface Feature { key: string; label_ar: string; label_en: string; enabled_globally: boolean }
const PLANS = ['basic', 'standard', 'premium']

export default function AdminFeatures() {
  const { lang } = useI18n()
  const ar = lang === 'ar'
  const toast = useToast()
  const [features, setFeatures] = useState<Feature[] | null>(null)
  const [pf, setPf] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const [f, p] = await Promise.all([
      supabase.from('features').select('key,label_ar,label_en,enabled_globally').order('sort_order'),
      supabase.from('plan_features').select('plan,feature_key'),
    ])
    if (f.error) toast('error', friendlyError(f.error, lang))
    setFeatures((f.data as Feature[]) ?? [])
    setPf(new Set(((p.data as { plan: string; feature_key: string }[]) ?? []).map((x) => `${x.plan}:${x.feature_key}`)))
  }, [lang, toast])
  useEffect(() => { void load() }, [load])

  const call = async (fn: () => PromiseLike<{ error: unknown }>) => {
    if (busy) return
    setBusy(true)
    const { error } = await fn()
    setBusy(false)
    if (error) { toast('error', friendlyError(error, lang)); return }
    await load()
  }

  if (!features) return <Spinner />
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-500">
        {ar ? 'التعطيل العام يوقف الميزة لكل المتاجر. مصفوفة الخطط تحدد ما تشمله كل خطة ترخيص. التخصيص لمتجر معين من صفحة «المتاجر والتراخيص». التطبيق يتم داخل قاعدة البيانات وليس بإخفاء الأزرار فقط.'
          : 'Global off disables a feature for all stores. The plan matrix sets what each plan includes. Per-store overrides are in Stores. Enforced in the database, not just in the UI.'}
      </p>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[560px]">
          <thead><tr><th className="th">{ar ? 'الميزة' : 'Feature'}</th><th className="th text-center">{ar ? 'عام' : 'Global'}</th>{PLANS.map((p) => <th key={p} className="th text-center">{p}</th>)}</tr></thead>
          <tbody>
            {features.map((f) => (
              <tr key={f.key} className="border-t border-slate-100 dark:border-white/10">
                <td className="td font-semibold">{ar ? f.label_ar : f.label_en}<div className="text-xs text-slate-400" dir="ltr">{f.key}</div></td>
                <td className="td text-center">
                  <input type="checkbox" className="h-5 w-5" checked={f.enabled_globally} disabled={busy}
                    onChange={(e) => void call(() => supabase.rpc('admin_set_global_feature', { p_key: f.key, p_enabled: e.target.checked }))} />
                </td>
                {PLANS.map((p) => (
                  <td key={p} className="td text-center">
                    <input type="checkbox" className="h-5 w-5" checked={pf.has(`${p}:${f.key}`)} disabled={busy}
                      onChange={(e) => void call(() => supabase.rpc('admin_set_plan_feature', { p_plan: p, p_key: f.key, p_enabled: e.target.checked }))} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
