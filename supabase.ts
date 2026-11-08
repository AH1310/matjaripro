import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

if (!url || !key) {
  // eslint-disable-next-line no-console
  console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY')
}

// مفتاح Publishable فقط. الأمان الفعلي يأتي من RLS والـ RPC في قاعدة البيانات.
export const supabase = createClient(url ?? 'http://invalid', key ?? 'invalid', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})

/** يحوّل أخطاء قاعدة البيانات إلى رسائل مفهومة للمستخدم. */
export function friendlyError(err: unknown, lang: 'ar' | 'en' = 'ar'): string {
  const raw = (err as { message?: string })?.message ?? String(err)
  const map: Record<string, [string, string]> = {
    forbidden: ['ليست لديك صلاحية لهذه العملية', 'You are not allowed to do this'],
    not_authenticated: ['سجّل الدخول أولًا', 'Please sign in first'],
    invalid_country: ['الدولة غير صحيحة', 'Invalid country'],
    request_not_pending: ['الطلب تمت معالجته بالفعل', 'Request already processed'],
    user_not_found: ['لا يوجد حساب بهذا البريد', 'No account with this email'],
    store_has_sales: ['لا يمكن تغيير الدولة بعد وجود مبيعات (حتى لا تختلط العملات)', 'Cannot change country after sales exist'],
    license_invalid: ['الترخيص منتهٍ أو موقوف', 'License expired or suspended'],
    device_limit_reached: ['تم الوصول للحد الأقصى من الأجهزة المسموحة', 'Device limit reached'],
    device_revoked: ['تم إلغاء تسجيل هذا الجهاز', 'This device was revoked'],
    invalid_quantity: ['كمية غير صحيحة', 'Invalid quantity'],
    product_not_found: ['المنتج غير موجود', 'Product not found'],
    discount_exceeds_subtotal: ['الخصم أكبر من الإجمالي', 'Discount exceeds subtotal'],
    paid_less_than_total: ['المبلغ المدفوع أقل من الإجمالي', 'Paid amount is less than total'],
    sale_not_cancellable: ['لا يمكن إلغاء هذه الفاتورة', 'Sale cannot be cancelled'],
    invalid_items: ['السلة فارغة أو غير صحيحة', 'Cart is empty or invalid'],
  }
  const i = lang === 'ar' ? 0 : 1
  if (raw.includes('insufficient_stock:')) {
    const name = raw.split('insufficient_stock:')[1]?.trim()
    return lang === 'ar' ? `الكمية المتاحة غير كافية: ${name}` : `Insufficient stock: ${name}`
  }
  if (raw.includes('feature_disabled:')) {
    return lang === 'ar' ? 'هذه الميزة غير مفعّلة لمتجرك' : 'This feature is not enabled for your store'
  }
  for (const k of Object.keys(map)) if (raw.includes(k)) return map[k][i]
  if (raw.toLowerCase().includes('row-level security')) return map.forbidden[i]
  if (raw.toLowerCase().includes('invalid login')) return lang === 'ar' ? 'البريد أو كلمة المرور غير صحيحة' : 'Invalid email or password'
  if (raw.toLowerCase().includes('email not confirmed')) return lang === 'ar' ? 'أكّد بريدك الإلكتروني أولًا من الرسالة المرسلة إليك' : 'Please confirm your email first'
  return lang === 'ar' ? 'حدث خطأ غير متوقع، حاول مرة أخرى' : 'Unexpected error, please try again'
}
