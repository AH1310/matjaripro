import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth, can } from '../../lib/auth'
import { useI18n } from '../../lib/i18n'
import { money } from '../../lib/countries'
import { supabase, friendlyError } from '../../lib/supabase'
import { Modal, Empty, useToast } from '../../components/ui'
import BarcodeScanner, { cameraScanSupported } from '../../components/BarcodeScanner'
import InvoiceView, { whatsappLink, type SaleItemRow, type SaleRow } from '../../components/InvoiceView'

interface Product { id: string; name: string; barcode: string | null; sku: string | null; price: number; stock: number; unit: string | null }
interface CartLine { product: Product; qty: number }
type Pay = 'cash' | 'card' | 'transfer' | 'mixed'

const clean = (s: string) => s.replace(/[%,()*\\]/g, ' ').trim()
const heldKey = (storeId: string) => `held_carts_${storeId}`

export default function POS() {
  const { t, lang } = useI18n()
  const ar = lang === 'ar'
  const { activeStore: store } = useAuth()
  const toast = useToast()
  const inputRef = useRef<HTMLInputElement>(null)

  const [q, setQ] = useState('')
  const [results, setResults] = useState<Product[]>([])
  const [searching, setSearching] = useState(false)
  const [cart, setCart] = useState<CartLine[]>([])
  const [discount, setDiscount] = useState('')
  const [pay, setPay] = useState<Pay>('cash')
  const [paid, setPaid] = useState('')
  const [custName, setCustName] = useState('')
  const [custPhone, setCustPhone] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [scanOpen, setScanOpen] = useState(false)
  const [heldOpen, setHeldOpen] = useState(false)
  const [done, setDone] = useState<{ sale: SaleRow; items: SaleItemRow[] } | null>(null)
  const clientRef = useRef<string>(crypto.randomUUID()) // يمنع تكرار الفاتورة عند إعادة الإرسال

  const storeId = store?.id
  const cur = store?.currency ?? 'SAR'
  const money_ = (n: number) => money(n, cur, lang)

  const held = useMemo(() => {
    if (!storeId) return [] as { id: string; at: string; cart: CartLine[] }[]
    try { return JSON.parse(localStorage.getItem(heldKey(storeId)) ?? '[]') as { id: string; at: string; cart: CartLine[] }[] } catch { return [] }
  }, [storeId, heldOpen, cart.length]) // eslint-disable-line react-hooks/exhaustive-deps

  // بحث بالاسم (Debounced)
  useEffect(() => {
    if (!storeId) return
    const term = clean(q)
    if (term.length < 1) { setResults([]); return }
    setSearching(true)
    const h = setTimeout(async () => {
      const { data } = await supabase.from('products').select('id,name,barcode,sku,price,stock,unit')
        .eq('store_id', storeId).eq('is_active', true).ilike('name', `%${term}%`).order('name').limit(30)
      setResults((data as Product[]) ?? [])
      setSearching(false)
    }, 250)
    return () => clearTimeout(h)
  }, [q, storeId])

  const addToCart = useCallback((p: Product) => {
    setCart((c) => {
      const i = c.findIndex((l) => l.product.id === p.id)
      if (i >= 0) return c.map((l, k) => (k === i ? { ...l, qty: l.qty + 1 } : l))
      return [...c, { product: p, qty: 1 }]
    })
  }, [])

  // إدخال الباركود: قارئ USB يكتب الرقم ثم Enter. أو إدخال يدوي. أو الكاميرا.
  const lookupCode = useCallback(async (raw: string) => {
    if (!storeId) return false
    const code = clean(raw)
    if (!code) return false
    const { data } = await supabase.from('products').select('id,name,barcode,sku,price,stock,unit')
      .eq('store_id', storeId).eq('is_active', true).or(`barcode.eq.${code},sku.eq.${code}`).limit(1)
    const p = (data as Product[] | null)?.[0]
    if (!p) return false
    addToCart(p)
    return true
  }, [storeId, addToCart])

  const onEnter = async () => {
    if (!q.trim()) return
    if (await lookupCode(q)) { setQ(''); setResults([]); return }
    if (results.length === 1) { addToCart(results[0]); setQ(''); setResults([]); return }
    toast('error', ar ? 'لم يتم العثور على المنتج' : 'Product not found')
  }

  // اختصارات: F9 تأكيد، Esc مسح البحث
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'F2') { e.preventDefault(); inputRef.current?.focus() }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  const subtotal = cart.reduce((a, l) => a + Math.round(l.product.price * l.qty * 100) / 100, 0)
  const disc = Math.max(0, Number(discount) || 0)
  const taxOn = !!store?.tax_enabled && can(store, 'taxes')
  const tax = taxOn ? Math.round(((subtotal - disc) * Number(store?.tax_rate ?? 0)) / 100 * 100) / 100 : 0
  const total = Math.max(0, subtotal - disc + tax)
  const paidNum = paid === '' ? total : Number(paid) || 0
  const change = paidNum - total

  const setQty = (id: string, qty: number) => setCart((c) => c.map((l) => (l.product.id === id ? { ...l, qty: Math.max(0, qty) } : l)).filter((l) => l.qty > 0))

  const reset = () => { setCart([]); setDiscount(''); setPaid(''); setCustName(''); setCustPhone(''); setNotes(''); setPay('cash'); clientRef.current = crypto.randomUUID() }

  const hold = () => {
    if (!storeId || cart.length === 0) return
    const next = [...held, { id: crypto.randomUUID(), at: new Date().toISOString(), cart }]
    try { localStorage.setItem(heldKey(storeId), JSON.stringify(next)) } catch { /* ignore */ }
    reset(); toast('info', ar ? 'تم تعليق الفاتورة على هذا الجهاز' : 'Cart held on this device')
  }
  const resume = (id: string) => {
    if (!storeId) return
    const h = held.find((x) => x.id === id); if (!h) return
    setCart(h.cart)
    try { localStorage.setItem(heldKey(storeId), JSON.stringify(held.filter((x) => x.id !== id))) } catch { /* ignore */ }
    setHeldOpen(false)
  }

  const confirmSale = async () => {
    if (!storeId || busy || cart.length === 0) return
    if (pay === 'cash' && paidNum < total) { toast('error', ar ? 'المبلغ المستلم أقل من الإجمالي' : 'Received amount is less than total'); return }
    setBusy(true)
    // الأسعار والإجماليات والضريبة تُحسب وتُتحقق على الخادم. نرسل المعرّفات والكميات فقط.
    const { data, error } = await supabase.rpc('create_sale', {
      p_store: storeId,
      p_items: cart.map((l) => ({ product_id: l.product.id, qty: l.qty })),
      p_discount: disc, p_payment_method: pay, p_paid: pay === 'cash' ? paidNum : total,
      p_customer_name: custName || null, p_customer_phone: custPhone || null, p_notes: notes || null,
      p_client_ref: clientRef.current,
    })
    if (error) { setBusy(false); toast('error', friendlyError(error, lang)); return }
    const res = data as { id: string }
    const [s, it] = await Promise.all([
      supabase.from('sales').select('*').eq('id', res.id).single(),
      supabase.from('sale_items').select('id,name,qty,unit_price,total').eq('sale_id', res.id),
    ])
    setBusy(false)
    toast('success', t('saleDone'))
    if (s.data) setDone({ sale: s.data as SaleRow, items: (it.data as SaleItemRow[]) ?? [] })
    reset(); setQ(''); setResults([])
  }

  if (!store) return null
  const canWhats = can(store, 'whatsapp')

  return (
    <div className="grid gap-3 lg:grid-cols-[1fr_380px]">
      {/* البحث والمنتجات والسلة */}
      <div className="space-y-3">
        <div className="card flex flex-wrap items-center gap-2 p-3">
          <input ref={inputRef} autoFocus className="input min-w-0 flex-1" placeholder={t('barcodeOrName')} value={q}
            onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void onEnter() } }} />
          {can(store, 'barcode') && (
            <button className="btn-ghost" title={ar ? 'مسح بالكاميرا' : 'Scan with camera'} onClick={() => setScanOpen(true)} disabled={!cameraScanSupported()}>📷</button>
          )}
          <button className="btn-warn" onClick={() => setHeldOpen(true)}>{t('held')} ({held.length})</button>
        </div>

        {(results.length > 0 || searching) && (
          <div className="card grid gap-2 p-3 sm:grid-cols-2 xl:grid-cols-3">
            {searching && results.length === 0 && <div className="skeleton h-14" />}
            {results.map((p) => (
              <button key={p.id} onClick={() => { addToCart(p); setQ(''); setResults([]); inputRef.current?.focus() }}
                className="rounded-xl border border-slate-200 p-3 text-start hover:border-brand-500 dark:border-white/10">
                <div className="font-bold">{p.name}</div>
                <div className="flex justify-between text-xs text-slate-500"><span>{money_(p.price)}</span><span className={Number(p.stock) <= 0 ? 'text-red-500' : ''}>{t('stock')}: {Number(p.stock)}</span></div>
              </button>
            ))}
          </div>
        )}

        <div className="card overflow-x-auto">
          {cart.length === 0 ? <Empty text={ar ? 'السلة فارغة — ابحث أو امسح باركود' : 'Cart is empty — search or scan'} /> : (
            <table className="w-full min-w-[480px]">
              <thead><tr><th className="th">{t('product')}</th><th className="th">{t('price')}</th><th className="th">{t('qty')}</th><th className="th">{ar ? 'الإجمالي' : 'Total'}</th><th /></tr></thead>
              <tbody>
                {cart.map((l) => (
                  <tr key={l.product.id} className="border-t border-slate-100 dark:border-white/10">
                    <td className="td font-bold">{l.product.name}{Number(l.product.stock) < l.qty && !store.allow_negative_stock && <div className="text-xs text-red-500">{ar ? 'تتجاوز المتاح' : 'Exceeds stock'}: {Number(l.product.stock)}</div>}</td>
                    <td className="td">{Number(l.product.price).toFixed(2)}</td>
                    <td className="td">
                      <div className="flex items-center gap-1">
                        <button className="btn-ghost !px-2 !py-1" onClick={() => setQty(l.product.id, l.qty - 1)}>−</button>
                        <input className="input !w-16 !px-1 !py-1 text-center" type="number" min={0} step="any" value={l.qty} onChange={(e) => setQty(l.product.id, Number(e.target.value))} />
                        <button className="btn-ghost !px-2 !py-1" onClick={() => setQty(l.product.id, l.qty + 1)}>+</button>
                      </div>
                    </td>
                    <td className="td">{(l.product.price * l.qty).toFixed(2)}</td>
                    <td className="td"><button className="btn-danger !px-2 !py-1" onClick={() => setQty(l.product.id, 0)} aria-label="remove">🗑</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* ملخص الفاتورة */}
      <div className="card h-fit space-y-3 p-4 lg:sticky lg:top-3">
        <h2 className="font-extrabold">{t('cart')}</h2>
        <div className="space-y-1 text-sm">
          <Line k={t('subtotal')} v={money_(subtotal)} />
          {can(store, 'discounts') && (
            <div className="flex items-center justify-between gap-2"><span>{t('discount')}</span>
              <input className="input !w-28 !py-1 text-end" type="number" min={0} step="any" placeholder="0.00" value={discount} onChange={(e) => setDiscount(e.target.value)} /></div>
          )}
          {taxOn && <Line k={`${t('tax')} (${store.tax_rate}%)`} v={money_(tax)} />}
          <div className="flex justify-between border-t pt-2 text-xl font-extrabold text-emerald-600"><span>{t('total')}</span><span>{money_(total)}</span></div>
        </div>

        <div>
          <div className="label">{t('paymentMethod')}</div>
          <div className="grid grid-cols-4 gap-1">
            {(['cash', 'card', 'transfer', 'mixed'] as Pay[]).map((p) => (
              <button key={p} onClick={() => setPay(p)} className={`rounded-lg border px-1 py-2 text-xs font-bold ${pay === p ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-700/20' : 'border-slate-300 dark:border-white/15'}`}>{t(p)}</button>
            ))}
          </div>
          {pay !== 'cash' && <p className="mt-1 text-[11px] text-slate-400">{ar ? 'تسجيل طريقة الدفع فقط — لا يوجد تكامل مع بوابة دفع.' : 'Recording only — no payment gateway integration.'}</p>}
        </div>

        {pay === 'cash' && (
          <div className="grid grid-cols-2 gap-2">
            <div><label className="label">{t('paid')}</label><input className="input" type="number" min={0} step="any" placeholder={total.toFixed(2)} value={paid} onChange={(e) => setPaid(e.target.value)} /></div>
            <div><label className="label">{t('change')}</label><div className={`input flex items-center font-bold ${change < 0 ? 'text-red-500' : 'text-emerald-600'}`}>{money_(Math.max(change, 0))}</div></div>
          </div>
        )}

        <details className="text-sm">
          <summary className="cursor-pointer font-semibold">{ar ? 'بيانات العميل / ملاحظات' : 'Customer / notes'}</summary>
          <div className="mt-2 space-y-2">
            <input className="input" maxLength={120} placeholder={t('customerName')} value={custName} onChange={(e) => setCustName(e.target.value)} />
            <input className="input" dir="ltr" inputMode="tel" placeholder={t('customerPhone')} value={custPhone} onChange={(e) => setCustPhone(e.target.value)} />
            <input className="input" maxLength={500} placeholder={t('notes')} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </details>

        <button className="btn-success w-full !py-3 text-base" disabled={busy || cart.length === 0} onClick={() => void confirmSale()}>
          {busy ? t('loading') : `✔ ${t('confirmSale')}`}
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-warn" disabled={cart.length === 0} onClick={hold}>{t('hold')}</button>
          <button className="btn-danger" disabled={cart.length === 0} onClick={reset}>{t('clearCart')}</button>
        </div>
      </div>

      <BarcodeScanner open={scanOpen} lang={lang} onClose={() => setScanOpen(false)}
        onResult={(code) => { setScanOpen(false); void lookupCode(code).then((ok) => { if (!ok) toast('error', ar ? 'لم يتم العثور على المنتج' : 'Product not found') }) }} />

      <Modal open={heldOpen} onClose={() => setHeldOpen(false)} title={t('held')}>
        {held.length === 0 ? <Empty text={t('empty')} /> : held.map((h) => (
          <div key={h.id} className="mb-2 flex items-center justify-between rounded-xl border border-slate-200 p-3 text-sm dark:border-white/10">
            <span>{new Date(h.at).toLocaleTimeString('en-GB')} · {h.cart.length} {ar ? 'صنف' : 'items'}</span>
            <button className="btn-primary !py-1.5" onClick={() => resume(h.id)}>{ar ? 'استكمال' : 'Resume'}</button>
          </div>
        ))}
        <p className="text-[11px] text-slate-400">{ar ? 'الفواتير المعلّقة محفوظة على هذا الجهاز فقط.' : 'Held carts are stored on this device only.'}</p>
      </Modal>

      <Modal open={!!done} onClose={() => setDone(null)} title={t('saleDone')}>
        {done && <>
          <InvoiceView store={store} sale={done.sale} items={done.items} lang={lang} />
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn-primary" onClick={() => window.print()}>🖨 {t('print')}</button>
            {canWhats && <a className="btn-success" target="_blank" rel="noopener noreferrer" href={whatsappLink(store, done.sale, done.items, lang)}>{t('sendWhatsApp')}</a>}
            <button className="btn-ghost ms-auto" onClick={() => { setDone(null); inputRef.current?.focus() }}>{t('newSale')}</button>
          </div>
        </>}
      </Modal>
    </div>
  )
}

function Line({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between"><span>{k}</span><span>{v}</span></div>
}
