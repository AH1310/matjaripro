import { toWhatsAppNumber, countryOf, money } from '../lib/countries'
import type { StoreCtx } from '../lib/auth'

export interface SaleRow {
  id: string; invoice_no: string | null; created_at: string; cashier_name: string | null
  customer_name: string | null; customer_phone: string | null
  subtotal: number; discount: number; tax: number; total: number
  payment_method: string | null; paid_amount: number; notes: string | null; status: string; currency: string | null
}
export interface SaleItemRow { id: string; name: string | null; qty: number; unit_price: number; total: number }

const PAY: Record<string, [string, string]> = { cash: ['نقدي', 'Cash'], card: ['بطاقة', 'Card'], transfer: ['تحويل', 'Transfer'], mixed: ['مختلط', 'Mixed'] }

export function whatsappLink(store: StoreCtx, sale: SaleRow, items: SaleItemRow[], lang: 'ar' | 'en'): string {
  const cur = sale.currency ?? store.currency
  const ar = lang === 'ar'
  const lines = [
    `*${store.name}*`,
    `${ar ? 'فاتورة رقم' : 'Invoice'}: ${sale.invoice_no ?? ''}`,
    `${ar ? 'التاريخ' : 'Date'}: ${new Date(sale.created_at).toLocaleString('en-GB')}`,
    '',
    ...items.map((i) => `• ${i.name} × ${Number(i.qty)} = ${money(i.total, cur, lang)}`),
    '',
    ...(Number(sale.discount) > 0 ? [`${ar ? 'الخصم' : 'Discount'}: ${money(sale.discount, cur, lang)}`] : []),
    ...(Number(sale.tax) > 0 ? [`${ar ? 'الضريبة' : 'Tax'}: ${money(sale.tax, cur, lang)}`] : []),
    `*${ar ? 'الإجمالي' : 'Total'}: ${money(sale.total, cur, lang)}*`,
    '',
    ar ? 'شكرًا لتسوقكم معنا' : 'Thank you for shopping with us',
  ]
  const text = encodeURIComponent(lines.join('\n'))
  const num = sale.customer_phone ? toWhatsAppNumber(sale.customer_phone, store.country ?? 'SA') : null
  // يفتح واتساب برسالة جاهزة؛ المستخدم هو من يضغط "إرسال" (لا إرسال تلقائي).
  return num ? `https://wa.me/${num}?text=${text}` : `https://wa.me/?text=${text}`
}

export default function InvoiceView({ store, sale, items, lang }: { store: StoreCtx; sale: SaleRow; items: SaleItemRow[]; lang: 'ar' | 'en' }) {
  const ar = lang === 'ar'
  const cur = sale.currency ?? store.currency
  const c = countryOf(store.country)
  return (
    <div id="invoice-print" className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-900" dir={ar ? 'rtl' : 'ltr'}>
      <div className="text-center">
        {store.logo_url && <img src={store.logo_url} alt="" className="mx-auto mb-2 h-14 object-contain" />}
        <h2 className="text-lg font-extrabold">{store.name}</h2>
        {store.address && <div className="text-xs">{store.address}</div>}
        {store.phone && <div className="text-xs" dir="ltr">{store.phone}</div>}
      </div>
      <hr className="my-3" />
      <div className="flex justify-between text-xs">
        <span>{ar ? 'فاتورة' : 'Invoice'}: <b>{sale.invoice_no}</b></span>
        <span dir="ltr">{new Date(sale.created_at).toLocaleString('en-GB')}</span>
      </div>
      {sale.cashier_name && <div className="text-xs">{ar ? 'الموظف' : 'Staff'}: {sale.cashier_name}</div>}
      {sale.customer_name && <div className="text-xs">{ar ? 'العميل' : 'Customer'}: {sale.customer_name}</div>}
      {sale.status === 'cancelled' && <div className="my-2 rounded bg-red-100 p-1 text-center font-bold text-red-700">{ar ? 'ملغاة' : 'CANCELLED'}</div>}
      <table className="my-3 w-full text-xs">
        <thead><tr className="border-b"><th className="py-1 text-start">{ar ? 'المنتج' : 'Item'}</th><th>{ar ? 'الكمية' : 'Qty'}</th><th>{ar ? 'السعر' : 'Price'}</th><th className="text-end">{ar ? 'الإجمالي' : 'Total'}</th></tr></thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.id} className="border-b border-slate-100">
              <td className="py-1">{i.name}</td><td className="text-center">{Number(i.qty)}</td>
              <td className="text-center">{Number(i.unit_price).toFixed(2)}</td><td className="text-end">{Number(i.total).toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="space-y-1 text-xs">
        <Row k={ar ? 'الإجمالي قبل الخصم' : 'Subtotal'} v={money(sale.subtotal, cur, lang)} />
        {Number(sale.discount) > 0 && <Row k={ar ? 'الخصم' : 'Discount'} v={`- ${money(sale.discount, cur, lang)}`} />}
        {Number(sale.tax) > 0 && <Row k={`${ar ? c.taxNameAr : c.taxNameEn} (${store.tax_rate}%)`} v={money(sale.tax, cur, lang)} />}
        <div className="flex justify-between border-t pt-1 text-base font-extrabold"><span>{ar ? 'الإجمالي' : 'Total'}</span><span>{money(sale.total, cur, lang)}</span></div>
        <Row k={ar ? 'طريقة الدفع' : 'Payment'} v={(PAY[sale.payment_method ?? 'cash'] ?? ['', ''])[ar ? 0 : 1]} />
        <Row k={ar ? 'المدفوع' : 'Paid'} v={money(sale.paid_amount, cur, lang)} />
      </div>
      {sale.notes && <p className="mt-2 text-xs text-slate-500">{sale.notes}</p>}
      <p className="mt-3 text-center text-[10px] text-slate-400">Matjari Pro · Developed by AH13</p>
    </div>
  )
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between"><span>{k}</span><span>{v}</span></div>
}
