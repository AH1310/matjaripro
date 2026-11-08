export type CountryCode = 'SA' | 'EG'

export interface CountryConfig {
  code: CountryCode
  nameAr: string
  nameEn: string
  currency: 'SAR' | 'EGP'
  currencyAr: string
  currencySymbolAr: string
  timezone: string
  defaultTax: number
  taxNameAr: string
  taxNameEn: string
  dialCode: string      // لتحويل أرقام واتساب المحلية للصيغة الدولية
  locale: string
  flag: string
}

export const COUNTRIES: Record<CountryCode, CountryConfig> = {
  SA: {
    code: 'SA', nameAr: 'السعودية', nameEn: 'Saudi Arabia', currency: 'SAR', currencyAr: 'ريال سعودي',
    currencySymbolAr: 'ر.س', timezone: 'Asia/Riyadh', defaultTax: 15,
    taxNameAr: 'ضريبة القيمة المضافة', taxNameEn: 'VAT', dialCode: '966', locale: 'ar-SA-u-nu-latn', flag: '🇸🇦',
  },
  EG: {
    code: 'EG', nameAr: 'مصر', nameEn: 'Egypt', currency: 'EGP', currencyAr: 'جنيه مصري',
    currencySymbolAr: 'ج.م', timezone: 'Africa/Cairo', defaultTax: 14,
    taxNameAr: 'ضريبة القيمة المضافة', taxNameEn: 'VAT', dialCode: '20', locale: 'ar-EG-u-nu-latn', flag: '🇪🇬',
  },
}

export function countryOf(code?: string | null): CountryConfig {
  return COUNTRIES[(code as CountryCode) ?? 'SA'] ?? COUNTRIES.SA
}

/** تنسيق مبلغ بعملة المتجر (لا نخلط العملات أبدًا: العملة تأتي من المتجر). */
export function money(amount: number | string | null | undefined, currency: string | null | undefined, lang: 'ar' | 'en' = 'ar'): string {
  const n = Number(amount ?? 0)
  const cur = currency === 'EGP' ? 'EGP' : 'SAR'
  const sym = lang === 'ar' ? (cur === 'EGP' ? 'ج.م' : 'ر.س') : cur
  return `${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${sym}`
}

/** تحويل رقم هاتف محلي لصيغة دولية لرابط واتساب (wa.me) حسب دولة المتجر. */
export function toWhatsAppNumber(raw: string, country: CountryCode): string | null {
  let d = raw.replace(/[^\d+]/g, '')
  if (!d) return null
  if (d.startsWith('+')) d = d.slice(1)
  else if (d.startsWith('00')) d = d.slice(2)
  else {
    const dial = COUNTRIES[country].dialCode
    if (d.startsWith('0')) d = d.slice(1)
    if (!d.startsWith(dial)) d = dial + d
  }
  return d.length >= 8 && d.length <= 15 ? d : null
}
