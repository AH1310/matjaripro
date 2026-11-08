import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../lib/auth'
import { useI18n } from '../../lib/i18n'
import { money } from '../../lib/countries'
import { supabase, friendlyError } from '../../lib/supabase'
import { ConfirmModal, Empty, Modal, TableSkeleton, useToast } from '../../components/ui'
import InvoiceView, { whatsappLink, type SaleItemRow, type SaleRow } from '../../components/InvoiceView'

const PAGE = 20

export default function Invoices() {
  const { t, lang } = useI18n()
  const ar = lang === 'ar'
  const { activeStore: store } = useAuth()
  const toast = useToast()
  const [rows, setRows] = useState<SaleRow[] | null>(null)
  const [count, setCount] = useState(0)
  const [page, setPage] = useState(0)
  const [q, setQ] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [view, setView] = useState<{ sale: SaleRow; items: SaleItemRow[] } | null>(null)
  const [cancel, setCancel] = useState<SaleRow | null>(null)

  const storeId = store?.id
  const load = useCallback(async () => {
    if (!storeId) return
    setRows(null)
    let query = supabase.from('sales').select('*', { count: 'exact' }).eq('store_id', storeId).order('created_at', { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1)
    const term = q.replace(/[%,()*\\]/g, ' ').trim()
    if (term) query = query.or(`invoice_no.ilike.%${term}%,customer_name.ilike.%${term}%,customer_phone.ilike.%${term}%`)
    if (from) query = query.gte('created_at', new Date(from + 'T00:00:00').toISOString())
    if (to) query = query.lte('created_at', new Date(to + 'T23:59:59').toISOString())
    const { data, count: c, error } = await query
    if (error) toast('error', friendlyError(error, lang))
    setRows((data as SaleRow[]) ?? []); setCount(c ?? 0)
  }, [storeId, page, q, from, to, lang, toast])
  useEffect(() => { const h = setTimeout(() => { void load() }, 250); return () => clearTimeout(h) }, [load])

  if (!store) return null
  const canCancel = store.role !== 'cashier'

  const open = async (s: SaleRow) => {
    const { data, error } = await supabase.from('sale_items').select('id,name,qty,unit_price,total').eq('sale_id', s.id)
    if (error) { toast('error', friendlyError(error, lang)); return }
    setView({ sale: s, items: (data as SaleItemRow[]) ?? [] })
  }
  const pages = Math.max(1, Math.ceil(count / PAGE))

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <input className="input max-w-xs" placeholder={ar ? 'رقم الفاتورة / العميل' : 'Invoice no. / customer'} value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} />
        <div><label className="label">{ar ? 'من' : 'From'}</label><input type="date" className="input" value={from} onChange={(e) => { setFrom(e.target.value); setPage(0) }} /></div>
        <div><label className="label">{ar ? 'إلى' : 'To'}</label><input type="date" className="input" value={to} onChange={(e) => { setTo(e.target.value); setPage(0) }} /></div>
      </div>
      <div className="card overflow-x-auto">
        {rows === null ? <TableSkeleton /> : rows.length === 0 ? <Empty text={t('empty')} /> : (
          <table className="w-full min-w-[640px]">
            <thead><tr><th className="th">#</th><th className="th">{ar ? 'التاريخ' : 'Date'}</th><th className="th">{ar ? 'العميل' : 'Customer'}</th><th className="th">{ar ? 'الموظف' : 'Staff'}</th><th className="th">{t('total')}</th><th className="th">{ar ? 'الحالة' : 'Status'}</th><th className="th" /></tr></thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id} className="border-t border-slate-100 dark:border-white/10">
                  <td className="td font-bold" dir="ltr">{s.invoice_no}</td>
                  <td className="td text-xs" dir="ltr">{new Date(s.created_at).toLocaleString('en-GB')}</td>
                  <td className="td">{s.customer_name ?? '—'}</td>
                  <td className="td text-xs">{s.cashier_name ?? '—'}</td>
                  <td className="td font-bold">{money(s.total, s.currency ?? store.currency, lang)}</td>
                  <td className="td"><span className={`badge ${s.status === 'completed' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>{s.status === 'completed' ? (ar ? 'مكتملة' : 'Completed') : (ar ? 'ملغاة' : 'Cancelled')}</span></td>
                  <td className="td whitespace-nowrap text-end">
                    <button className="btn-ghost !py-1.5" onClick={() => void open(s)}>{t('viewInvoice')}</button>{' '}
                    {canCancel && s.status === 'completed' && <button className="btn-danger !py-1.5" onClick={() => setCancel(s)}>{ar ? 'إلغاء' : 'Cancel'}</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <div className="flex items-center justify-center gap-3 text-sm">
        <button className="btn-ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>‹</button>
        <span>{page + 1} / {pages}</span>
        <button className="btn-ghost" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>›</button>
      </div>

      <Modal open={!!view} onClose={() => setView(null)} title={t('viewInvoice')}>
        {view && <>
          <InvoiceView store={store} sale={view.sale} items={view.items} lang={lang} />
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn-primary" onClick={() => window.print()}>🖨 {t('print')}</button>
            {store.features.includes('whatsapp') && <a className="btn-success" target="_blank" rel="noopener noreferrer" href={whatsappLink(store, view.sale, view.items, lang)}>{t('sendWhatsApp')}</a>}
          </div>
        </>}
      </Modal>

      <ConfirmModal open={!!cancel} danger title={t('cancelInvoice')}
        message={ar ? `إلغاء الفاتورة ${cancel?.invoice_no}؟ ستعود الكميات للمخزون.` : `Cancel ${cancel?.invoice_no}? Stock will be restored.`}
        onClose={() => setCancel(null)}
        onConfirm={async () => {
          const { error } = await supabase.rpc('cancel_sale', { p_sale: cancel!.id, p_reason: null })
          if (error) toast('error', friendlyError(error, lang)); else { toast('success', ar ? 'تم إلغاء الفاتورة' : 'Invoice cancelled'); void load() }
        }} />
    </div>
  )
}
