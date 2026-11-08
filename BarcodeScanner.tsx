import { useEffect, useRef, useState } from 'react'
import { Modal } from './ui'

// BarcodeDetector مدعوم في Chrome/Edge/Android. غير مدعوم في Safari (iPhone) حاليًا.
// في هذه الحالة يبقى الإدخال اليدوي وقارئ USB (يعمل كلوحة مفاتيح) متاحين.
type BD = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> }
declare global { interface Window { BarcodeDetector?: new (o?: { formats: string[] }) => BD } }

export const cameraScanSupported = () => typeof window !== 'undefined' && !!window.BarcodeDetector && !!navigator.mediaDevices?.getUserMedia

export default function BarcodeScanner({ open, onClose, onResult, lang }: {
  open: boolean; onClose: () => void; onResult: (code: string) => void; lang: 'ar' | 'en'
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    let stream: MediaStream | null = null
    let raf = 0
    let stopped = false
    setErr(null)
    ;(async () => {
      try {
        if (!cameraScanSupported()) throw new Error('unsupported')
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
        const v = videoRef.current
        if (!v) return
        v.srcObject = stream
        await v.play()
        const det = new window.BarcodeDetector!({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code'] })
        const tick = async () => {
          if (stopped) return
          try {
            const r = await det.detect(v)
            if (r.length > 0) { onResult(r[0].rawValue); return }
          } catch { /* تجاهل إطار فاشل */ }
          raf = requestAnimationFrame(() => { void tick() })
        }
        void tick()
      } catch (e) {
        const m = (e as Error).message
        setErr(m === 'unsupported'
          ? (lang === 'ar' ? 'متصفحك لا يدعم قراءة الباركود بالكاميرا. استخدم الإدخال اليدوي أو قارئ USB.' : 'Camera scanning is not supported in this browser. Use manual entry or a USB scanner.')
          : (lang === 'ar' ? 'تعذّر فتح الكاميرا. تأكد من منح الإذن.' : 'Could not open the camera. Check permission.'))
      }
    })()
    return () => { stopped = true; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()) }
  }, [open, onResult, lang])

  return (
    <Modal open={open} onClose={onClose} title={lang === 'ar' ? 'مسح الباركود بالكاميرا' : 'Scan barcode'}>
      {err ? <p className="text-sm text-red-500">{err}</p> : <video ref={videoRef} className="w-full rounded-xl bg-black" playsInline muted />}
    </Modal>
  )
}
