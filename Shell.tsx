import { useState, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { Footer, LangToggle, ThemeToggle } from './ui'

export interface NavItem { to: string; label: string; icon: string; end?: boolean }

export default function Shell({ nav, title, children, topExtra }: {
  nav: NavItem[]; title: string; children: ReactNode; topExtra?: ReactNode
}) {
  const { t } = useI18n()
  const { signOut, session } = useAuth()
  const [open, setOpen] = useState(false)

  const links = (
    <nav className="flex flex-1 flex-col gap-1 p-3">
      {nav.map((n) => (
        <NavLink key={n.to} to={n.to} end={n.end} onClick={() => setOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold transition ${isActive ? 'bg-emerald-600 text-white' : 'text-slate-200 hover:bg-white/10'}`}>
          <span className="w-5 text-center">{n.icon}</span>{n.label}
        </NavLink>
      ))}
      <button onClick={() => void signOut()} className="mt-auto flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold text-slate-200 hover:bg-white/10">
        <span className="w-5 text-center">⎋</span>{t('logout')}
      </button>
    </nav>
  )

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* الشريط الجانبي: يمين في RTL ويسار في LTR (start) */}
      <aside className="hidden w-56 shrink-0 flex-col bg-gradient-to-b from-navy-900 to-navy-950 lg:flex">
        <div className="flex flex-col items-center gap-1 p-4">
          <img src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" className="h-16 w-16 rounded-2xl" />
          <b className="text-white">{t('appName')}</b>
        </div>
        {links}
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-black/50" />
          <aside className="absolute inset-y-0 start-0 flex w-64 flex-col bg-navy-900" onClick={(e) => e.stopPropagation()}>{links}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-2 bg-gradient-to-l from-brand-600 to-brand-500 p-3 text-white">
          <button className="rounded-lg bg-white/20 px-3 py-1.5 lg:hidden" onClick={() => setOpen(true)} aria-label="menu">☰</button>
          <h1 className="flex-1 truncate text-base font-extrabold">{title}</h1>
          {topExtra}
          <span className="hidden text-xs opacity-80 md:inline" dir="ltr">{session?.user.email}</span>
          <LangToggle /><ThemeToggle />
        </header>
        <main className="flex-1 p-3 sm:p-4">{children}</main>
        <Footer />
      </div>
    </div>
  )
}
