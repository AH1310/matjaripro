import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type Lang = 'ar' | 'en'

const dict: Record<string, [string, string]> = {
  appName: ['متجري برو', 'Matjari Pro'],
  login: ['تسجيل الدخول', 'Sign in'],
  signup: ['إنشاء حساب', 'Create account'],
  logout: ['تسجيل الخروج', 'Sign out'],
  email: ['البريد الإلكتروني', 'Email'],
  password: ['كلمة المرور', 'Password'],
  forgot: ['نسيت كلمة المرور؟', 'Forgot password?'],
  sendReset: ['إرسال رابط الاستعادة', 'Send reset link'],
  resetSent: ['تم إرسال رابط الاستعادة إلى بريدك', 'Reset link sent to your email'],
  confirmEmailSent: ['أرسلنا رسالة تأكيد إلى بريدك. أكّد الحساب ثم سجّل الدخول.', 'We sent a confirmation email. Confirm, then sign in.'],
  haveAccount: ['لدي حساب بالفعل', 'I already have an account'],
  noAccount: ['ليس لدي حساب', "I don't have an account"],
  loading: ['جارٍ التحميل...', 'Loading...'],
  save: ['حفظ', 'Save'],
  cancel: ['إلغاء', 'Cancel'],
  confirm: ['تأكيد', 'Confirm'],
  delete: ['حذف', 'Delete'],
  search: ['بحث', 'Search'],
  empty: ['لا توجد بيانات', 'No data'],
  // store request
  requestStoreTitle: ['طلب إنشاء متجر', 'Request a store'],
  storeName: ['اسم المتجر', 'Store name'],
  phone: ['رقم الهاتف', 'Phone'],
  city: ['المدينة', 'City'],
  notes: ['ملاحظات', 'Notes'],
  country: ['الدولة', 'Country'],
  sendRequest: ['إرسال الطلب', 'Submit request'],
  requestPending: ['طلبك قيد المراجعة', 'Your request is under review'],
  requestApproved: ['تمت الموافقة', 'Approved'],
  requestRejected: ['تم رفض الطلب', 'Rejected'],
  myRequests: ['حالة طلباتي', 'My requests'],
  // nav
  home: ['الرئيسية', 'Home'],
  pos: ['نقطة البيع', 'Point of sale'],
  invoices: ['الفواتير', 'Invoices'],
  products: ['المنتجات', 'Products'],
  settings: ['الإعدادات', 'Settings'],
  // admin
  adminPanel: ['لوحة الإدارة', 'Admin panel'],
  dashboard: ['لوحة الإحصائيات', 'Dashboard'],
  requests: ['طلبات المتاجر', 'Store requests'],
  stores: ['المتاجر والتراخيص', 'Stores & licenses'],
  features: ['إدارة المميزات', 'Features'],
  audit: ['سجل العمليات', 'Audit log'],
  // pos
  barcodeOrName: ['ابحث بالاسم أو الباركود', 'Search by name or barcode'],
  cart: ['سلة البيع', 'Cart'],
  subtotal: ['الإجمالي قبل الخصم', 'Subtotal'],
  discount: ['الخصم', 'Discount'],
  tax: ['الضريبة', 'Tax'],
  total: ['الإجمالي الكلي', 'Total'],
  paymentMethod: ['طريقة الدفع', 'Payment method'],
  cash: ['نقدي', 'Cash'],
  card: ['بطاقة', 'Card'],
  transfer: ['تحويل', 'Transfer'],
  mixed: ['مختلط', 'Mixed'],
  paid: ['المبلغ المستلم', 'Amount received'],
  change: ['الباقي', 'Change'],
  confirmSale: ['تأكيد البيع', 'Confirm sale'],
  clearCart: ['إفراغ السلة', 'Clear cart'],
  hold: ['تعليق', 'Hold'],
  held: ['فواتير معلّقة', 'Held carts'],
  customerName: ['اسم العميل (اختياري)', 'Customer name (optional)'],
  customerPhone: ['رقم واتساب العميل (اختياري)', 'Customer WhatsApp (optional)'],
  qty: ['الكمية', 'Qty'],
  price: ['السعر', 'Price'],
  product: ['المنتج', 'Product'],
  stock: ['المخزون', 'Stock'],
  saleDone: ['تم حفظ الفاتورة', 'Sale saved'],
  viewInvoice: ['عرض الفاتورة', 'View invoice'],
  sendWhatsApp: ['إرسال عبر واتساب', 'Send via WhatsApp'],
  print: ['طباعة / PDF', 'Print / PDF'],
  newSale: ['فاتورة جديدة', 'New sale'],
  addProduct: ['إضافة منتج', 'Add product'],
  costPrice: ['سعر الشراء', 'Cost price'],
  salePrice: ['سعر البيع', 'Sale price'],
  barcode: ['الباركود', 'Barcode'],
  minStock: ['الحد الأدنى', 'Min stock'],
  unit: ['الوحدة', 'Unit'],
  category: ['التصنيف', 'Category'],
  lowStock: ['مخزون منخفض', 'Low stock'],
  cancelInvoice: ['إلغاء الفاتورة', 'Cancel invoice'],
  featureOff: ['هذه الميزة غير مفعّلة لمتجرك. تواصل مع الإدارة لتفعيلها.', 'This feature is not enabled for your store. Contact support.'],
  licenseExpired: ['الترخيص منتهٍ أو موقوف. تواصل مع الإدارة للتجديد.', 'License expired or suspended. Contact support to renew.'],
  developedBy: ['Developed by AH13', 'Developed by AH13'],
  waitingAdmin: ['لا يوجد متجر مرتبط بحسابك بعد.', 'No store is linked to your account yet.'],
}

interface I18n {
  lang: Lang
  setLang: (l: Lang) => void
  t: (k: string) => string
  dir: 'rtl' | 'ltr'
}

const Ctx = createContext<I18n | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => {
    try { return (localStorage.getItem('lang') as Lang) || 'ar' } catch { return 'ar' }
  })
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    try { localStorage.setItem('lang', lang) } catch { /* ignore */ }
  }, [lang])
  const value = useMemo<I18n>(() => ({
    lang, setLang, dir: lang === 'ar' ? 'rtl' : 'ltr',
    t: (k) => dict[k]?.[lang === 'ar' ? 0 : 1] ?? k,
  }), [lang])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useI18n(): I18n {
  const v = useContext(Ctx)
  if (!v) throw new Error('I18nProvider missing')
  return v
}
