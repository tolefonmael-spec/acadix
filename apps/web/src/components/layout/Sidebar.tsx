'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useAuthStore } from '@/store/auth.store'
import toast from 'react-hot-toast'

interface NavItem {
  label: string
  href: string
  icon: React.ReactNode
  badge?: number
}

export default function Sidebar({ items }: { items: NavItem[] }) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, logout } = useAuthStore()

  const handleLogout = () => {
    logout()
    toast.success('Déconnecté')
    router.push('/login')
  }

  const initials = user
    ? `${user.first_name?.[0] ?? ''}${user.last_name?.[0] ?? ''}`.toUpperCase()
    : '?'

  const roleLabel: Record<string, string> = {
    SCHOOL_DIRECTOR: 'Directeur',
    SCHOOL_ADMIN:    'Administration',
    TEACHER:         'Professeur',
    STUDENT:         'Élève',
    SUPER_ADMIN:     'Super Admin',
  }

  return (
    <aside
      className="fixed top-0 left-0 h-screen w-64 flex flex-col z-50 overflow-y-auto border-r"
      style={{ background: 'var(--sidebar-bg)', borderColor: 'rgba(255,255,255,0.07)' }}
    >
      {/* Logo Acadix */}
      <div className="px-5 py-5 border-b flex items-center gap-3 flex-shrink-0"
        style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
        {/* Logo SVG — fonctionne sans image externe */}
        <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: 'var(--brand)' }}>
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
            <path d="M11 2L3 19h4.5l1.5-3.5h4l1.5 3.5H19L11 2z" fill="white" opacity="0.95"/>
            <path d="M8.5 13L11 7.5l2.5 5.5H8.5z" fill="white" opacity="0.5"/>
          </svg>
        </div>
        <div className="min-w-0">
          <div className="text-white font-bold text-lg leading-none tracking-tight">Acadix</div>
          <div className="text-[11px] mt-0.5 truncate max-w-[140px]"
            style={{ color: 'rgba(255,255,255,0.4)' }}>
            {user?.school?.name ?? 'Plateforme académique'}
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {items.map((item) => {
          const active = pathname === item.href || (item.href !== '/dashboard/admin' && item.href !== '/dashboard/teacher' && item.href !== '/dashboard/student' && pathname.startsWith(item.href + '/'))
          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all"
              style={active
                ? { background: 'rgba(255,255,255,0.14)', color: 'white', fontWeight: 500 }
                : { color: 'rgba(255,255,255,0.55)' }
              }
              onMouseEnter={e => { if (!active) { (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.07)'; (e.currentTarget as HTMLElement).style.color = 'white' } }}
              onMouseLeave={e => { if (!active) { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = 'rgba(255,255,255,0.55)' } }}
            >
              <span className="flex-shrink-0 w-4 h-4">{item.icon}</span>
              <span className="flex-1 truncate">{item.label}</span>
              {item.badge != null && item.badge > 0 && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center"
                  style={{ background: 'var(--brand)', color: 'white' }}>
                  {item.badge}
                </span>
              )}
            </Link>
          )
        })}
      </nav>

      {/* Footer utilisateur */}
      <div className="px-3 py-4 border-t flex-shrink-0"
        style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm mb-3 transition-all"
          style={{ color: 'rgba(255,255,255,0.4)' }}
          onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = '#ff6b6b'; (e.currentTarget as HTMLElement).style.background = 'rgba(255,107,107,0.1)' }}
          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'rgba(255,255,255,0.4)'; (e.currentTarget as HTMLElement).style.background = 'transparent' }}
        >
          <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
            <path d="M6 2H2.5A1.5 1.5 0 0 0 1 3.5v8A1.5 1.5 0 0 0 2.5 13H6M10 10l3-2.5L10 5M13 7.5H5"
              stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          Se déconnecter
        </button>
        <div className="flex items-center gap-2.5 px-2">
          <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
            style={{ background: 'var(--brand)', color: 'white' }}>
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-white text-xs font-semibold truncate leading-snug">
              {user?.first_name} {user?.last_name}
            </div>
            <div className="text-[10px] truncate" style={{ color: 'rgba(255,255,255,0.35)' }}>
              {roleLabel[user?.role ?? ''] ?? user?.role}
            </div>
          </div>
        </div>
      </div>
    </aside>
  )
}
