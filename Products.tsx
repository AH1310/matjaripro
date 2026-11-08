import { useCallback, useEffect, useState } from 'react'
import { can, useAuth } from '../../lib/auth'
import { useI18n } from '../../lib/i18n'
import { money } from '../../lib/countries'
import { supabase, friendlyError } from '../../lib/supabase'
import { ConfirmModal, Empty, Modal, TableSkeleton, useToast } from '../../components/ui'

interface P {
  id: string; name: string; barcode: string | null; sku: string | null; category: string | null
  cost_price: number; price: number; stock: number; min_stock: number; unit: string | null
  supplier: string | null; expiry_date: string | null; is_active: boolean
}
const PAGE = 20
const clean = (s: string) => s.replace(/[%,()*\\]/g, ' ').trim()
const empty = { name: '', barcode: '', sku: '', category: '', cost_price: '0', price: '0', min_stock: '0', unit: 'قطعة', supplier: '', expiry_date: '', stock: '0' }

export default function Products() {
  const { t, lang } = useI18n()
  const ar = lang === 'ar'
  const { activeStore: store } = useAuth()
  const toast = useToast()
  const [rows, setRows] = useState<P[] | null>(null)
  const [count, setCount] = useState(0)
  const [page, setPage] = useState(0)
  const [q, setQ] = useState('')
  const [dq, setDq] = useState('')
  const [archived, setArchived] = useState(false)
  const [form, setForm] = useState<typeof empty | null>(null)
  const [editId, setEditId] = useState<string | null>(null)
  const [adjust, setAdjust] = useState<P | null>(null)
  const [adjQty, setAdjQty] = useState('')
  const [adjNote, setAdjNote] = useState('')
  const [arch, setArch] = useState<P | null>(null)
  const [busy, setBusy] = useState(false)

  const storeId = store?.id
  useEffect(() => { const h = setTimeout(() => { setDq(clean(q)); setPage(0) }, 300); return () => clearTimeout(h) }, [q])

  const load = useCallback(async () => {
    if (!storeId) return
    setRows(null)
    let query = supabase.from('products').select('id,name,barcode,sku,category,cost_price,price,stock,min_stock,unit,supplier,expiry_date,is_active', { count: 'exact' })
      .eq('store_id', storeId).eq('is_active', !archived).order('name').range(page * PAGE, page * PAGE + PAGE - 1)
    if (dq) query = query.or(`name.ilike.%${dq}%,barcode.eq.${dq},sku.eq.${dq}`)
    const { data, count: c, error } = await query
    if (error) toast('error', friendlyError(error, lang))
    setRows((data as P[]) ?? []); setCount(c ?? 0)
  }, [storeId, page, dq, archived, lang, toast])
  useEffect(() => { void load() }, [load])

  if (!store) return null
  const canInv = can(store, 'inventory')
  const num = (s: string) => Math.max(0, Number(s) || 0)

  const openNew = () => { setEditId(null); setForm({ ...empty }) }
  const openEdit = (p: P) => {
    setEditId(p.id)
    setForm({ name: p.name, barcode: p.barcode ?? '', sku: p.sku ?? '', category: p.category ?? '', cost_price: String(p.cost_price), price: String(p.price),
      min_stock: String(p.min_stock), unit: p.unit ?? '', supplier: p.supplier ?? '', expiry_date: p.expiry_date ?? '', stock: '0' })
  }

  const save = async () => {
    if (!form || busy || !form.name.trim()) return
    setBusy(true)
    const body = {
      name: form.name.trim().slice(0, 150), barcode: form.barcode.trim() || null, sku: form.sku.trim() || null,
      category: form.category.trim() || null, cost_price: num(form.cost_price), price: num(form.price), min_stock: num(form.min_stock),
      unit: form.unit.trim() || null, supplier: form.supplier.trim() || null, expiry_date: form.expiry_date || null,
    }
    if (editId) {
      const { error } = await supabase.from('products').update(body).eq('id', editId)
      setBusy(false)
      if (error) { toast('error', friendlyError(error, lang)); return }
    } else {
      const { data, error } = await supabase.from('products').insert({ ...body, store_id: store.id }).select('id').single()
      if (error) { setBusy(false); toast('error', friendlyError(error, lang)); return }
      // الكمية الابتدائية تمر عبر دالة المخزون ليُسجَّل في سجل الحركة
      const initial = num(form.stock)
      if (initial > 0 && canInv && data) {
        const r = await supabase.rpc('adjust_stock', { p_store: store.id, p_product: data.id, p_new_qty: initial, p_note: 'initial' })
        if (r.error) toast('error', friendlyError(r.error, lang))
      }
      setBusy(false)
    }
    toast('success', ar ? 'تم الحفظ' : 'Saved'); setForm(null); void load()
  }

  const doAdjust = async () => {
    if (!adjust || busy) return
    setBusy(true)
    const { error } = await supabase.rpc('adjust_stock', { p_store: store.id, p_product: adjust.id, p_new_qty: num(adjQty), p_note: adjNote || null })
    setBusy(false)
    if (error) { toast('error', friendlyError(error, lang)); return }
    toast('success', ar ? 'تم تعديل المخزون' : 'Stock adjusted'); setAdjust(null); void load()
  }

  const exportCsv = () => {
    const esc = (v: unknown) => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"` } // حماية من CSV injection
    const head = ['name', 'barcode', 'sku', 'category', 'cost_price', 'price', 'stock', 'min_stock', 'unit']
    const lines = [head.join(','), ...(rows ?? []).map((p) => [p.name, p.barcode, p.sku, p.category, p.cost_price, p.price, p.stock, p.min_stock, p.unit].map(esc).join(','))]
    const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'products.csv'; a.click(); URL.revokeObjectURL(a.href)
  }

  const f = (k: keyof typeof empty, v: string) => setForm((c) => (c ? { ...c, [k]: v } : c))
  const pages = Math.max(1, Math.ceil(count / PAGE))

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input className="input max-w-xs" placeholder={t('barcodeOrName')} value={q} onChange={(e) => setQ(e.target.value)} />
        <button className={archived ? 'btn-primary' : 'btn-ghost'} onClick={() => { setArchived(!archived); setPage(0) }}>{ar ? 'المؤرشفة' : 'Archived'}</button>
        <button className="btn-ghost" onClick={exportCsv} disabled={!rows?.length}>CSV ⬇</button>
        <button className="btn-primary ms-auto" onClick={openNew}>＋ {t('addProduct')}</button>
      </div>

      <div className="card overflow-x-auto">
        {rows === null ? <TableSkeleton /> : rows.length === 0 ? <Empty text={t('empty')} /> : (
          <table className="w-full min-w-[720px]">
            <thead><tr><th className="th">{t('product')}</th><th className="th">{t('barcode')}</th><th className="th">{t('costPrice')}</th><th className="th">{t('salePrice')}</th><th className="th">{t('stock')}</th><th className="th" /></tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="border-t border-slate-100 dark:border-white/10">
                  <td className="td font-bold">{p.name}<div className="text-xs text-slate-400">{p.category}</div></td>
                  <td className="td text-xs" dir="ltr">{p.barcode ?? p.sku ?? '—'}</td>
                  <td className="td">{money(p.cost_price, store.currency, lang)}</td>
                  <td className="td">{money(p.price, store.currency, lang)}</td>
                  <td className="td"><span className={Number(p.stock) <= Number(p.min_stock) ? 'font-bold text-red-500' : ''}>{Number(p.stock)}</span> <span className="text-xs text-slate-400">{p.unit}</span></td>
                  <td className="td whitespace-nowrap text-end">
                    {canInv && <button className="btn-ghost !py-1.5" onClick={() => { setAdjust(p); setAdjQty(String(p.stock)); setAdjNote('') }}>{ar ? 'جرد' : 'Adjust'}</button>}{' '}
                    <button className="btn-ghost !py-1.5" onClick={() => openEdit(p)}>✎</button>{' '}
                    <button className="btn-ghost !py-1.5" onClick={() => setArch(p)}>{p.is_active ? '🗄' : '↩'}</button>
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

      <Modal open={!!form} onClose={() => setForm(null)} title={editId ? (ar ? 'تعديل منتج' : 'Edit product') : t('addProduct')} wide>
        {form && <div className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="sm:col-span-2"><label className="label">{t('product')}</label><input className="input" maxLength={150} value={form.name} onChange={(e) => f('name', e.target.value)} /></div>
            <div><label className="label">{t('barcode')}</label><input className="input" dir="ltr" value={form.barcode} onChange={(e) => f('barcode', e.target.value)} /></div>
            <div><label className="label">SKU</label><input className="input" dir="ltr" value={form.sku} onChange={(e) => f('sku', e.target.value)} /></div>
            <div><label className="label">{t('category')}</label><input className="input" value={form.category} onChange={(e) => f('category', e.target.value)} /></div>
            <div><label className="label">{t('unit')}</label><input className="input" value={form.unit} onChange={(e) => f('unit', e.target.value)} /></div>
            <div><label className="label">{t('costPrice')} ({store.currency})</label><input className="input" type="number" min={0} step="any" value={form.cost_price} onChange={(e) => f('cost_price', e.target.value)} /></div>
            <div><label className="label">{t('salePrice')} ({store.currency})</label><input className="input" type="number" min={0} step="any" value={form.price} onChange={(e) => f('price', e.target.value)} /></div>
            <div><label className="label">{t('minStock')}</label><input className="input" type="number" min={0} step="any" value={form.min_stock} onChange={(e) => f('min_stock', e.target.value)} /></div>
            {!editId && <div><label className="label">{ar ? 'الكمية الابتدائية' : 'Initial stock'}</label><input className="input" type="number" min={0} step="any" disabled={!canInv} value={form.stock} onChange={(e) => f('stock', e.target.value)} />{!canInv && <p className="text-[11px] text-slate-400">{t('featureOff')}</p>}</div>}
            <div><label className="label">{ar ? 'المورد' : 'Supplier'}</label><input className="input" value={form.supplier} onChange={(e) => f('supplier', e.target.value)} /></div>
            <div><label className="label">{ar ? 'تاريخ الصلاحية' : 'Expiry'}</label><input className="input" type="date" value={form.expiry_date} onChange={(e) => f('expiry_date', e.target.value)} /></div>
          </div>
          <div className="flex justify-end gap-2"><button className="btn-ghost" onClick={() => setForm(null)}>{t('cancel')}</button><button className="btn-primary" disabled={busy || !form.name.trim()} onClick={() => void save()}>{t('save')}</button></div>
        </div>}
      </Modal>

      <Modal open={!!adjust} onClose={() => setAdjust(null)} title={`${ar ? 'جرد' : 'Adjust'}: ${adjust?.name ?? ''}`}>
        <div className="space-y-3">
          <div><label className="label">{ar ? 'الكمية الفعلية الجديدة' : 'New actual quantity'}</label><input className="input" type="number" min={0} step="any" value={adjQty} onChange={(e) => setAdjQty(e.target.value)} /></div>
          <div><label className="label">{t('notes')}</label><input className="input" maxLength={300} value={adjNote} onChange={(e) => setAdjNote(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><button className="btn-ghost" onClick={() => setAdjust(null)}>{t('cancel')}</button><button className="btn-primary" disabled={busy} onClick={() => void doAdjust()}>{t('save')}</button></div>
        </div>
      </Modal>

      <ConfirmModal open={!!arch} title={t('confirm')} danger={!!arch?.is_active}
        message={arch?.is_active ? (ar ? `أرشفة "${arch?.name}"؟ لن تظهر في الكاشير.` : `Archive "${arch?.name}"?`) : (ar ? `استرجاع "${arch?.name}"؟` : `Restore "${arch?.name}"?`)}
        onClose={() => setArch(null)}
        onConfirm={async () => {
          const { error } = await supabase.from('products').update({ is_active: !arch!.is_active }).eq('id', arch!.id)
          if (error) toast('error', friendlyError(error, lang)); else { toast('success', ar ? 'تم' : 'Done'); void load() }
        }} />
    </div>
  )
}
