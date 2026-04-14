'use client'
import AuthGuard from '@/components/layout/AuthGuard'
import Sidebar from '@/components/layout/Sidebar'
import Header from '@/components/layout/Header'
import { useAuthStore } from '@/store/auth.store'

const NAV = [
  { label: 'Tableau de bord', href: '/dashboard/admin', icon: <G /> },
  { label: 'Administration',  href: '/dashboard/admin/staff', icon: <P /> },
  { label: 'Professeurs',     href: '/dashboard/admin/teachers', icon: <T /> },
  { label: 'Élèves',          href: '/dashboard/admin/students', icon: <S /> },
  { label: 'Classes',         href: '/dashboard/admin/classes', icon: <C /> },
  { label: 'Matières',        href: '/dashboard/admin/subjects', icon: <M /> },
  { label: 'Examens',         href: '/dashboard/admin/exams', icon: <E /> },
  { label: 'Notes',           href: '/dashboard/admin/grades', icon: <N /> },
  { label: 'Paramètres',      href: '/dashboard/admin/settings', icon: <St /> },
]

export default function StudentsPage() {
  const { user } = useAuthStore()
  return (
    <AuthGuard allowedRoles={['SCHOOL_DIRECTOR', 'SCHOOL_ADMIN', 'SUPER_ADMIN']}>
      <div className="flex min-h-screen" style={{ background: 'var(--bg)' }}>
        <Sidebar items={NAV} />
        <div className="flex-1 ml-64 flex flex-col">
          <Header title="Students" subtitle={user?.school?.name} />
          <main className="flex-1 p-7">
            <div className="card p-8 text-center" style={{ color: 'var(--text2)' }}>
              <div className="text-4xl mb-4">🚧</div>
              <h2 className="text-lg font-semibold mb-2" style={{ color: 'var(--text)' }}>Section en cours de développement</h2>
              <p className="text-sm">Cette section sera disponible prochainement.</p>
            </div>
          </main>
        </div>
      </div>
    </AuthGuard>
  )
}

function G(){return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="1" y="1" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><rect x="9" y="1" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><rect x="1" y="9" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><rect x="9" y="9" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5"/></svg>}
function P(){return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="6" cy="5" r="2.5" stroke="currentColor" strokeWidth="1.5"/><path d="M1 13c0-2.76 2.24-5 5-5s5 2.24 5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/><circle cx="12" cy="5" r="2" stroke="currentColor" strokeWidth="1.5"/><path d="M14 12.5a4 4 0 0 0-3-1.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>}
function T(){return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="1" y="2" width="14" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><path d="M5 15h6M8 12v3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>}
function S(){return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M8 2l6 3-6 3-6-3 6-3z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/><path d="M4 7v4c0 1.1 1.8 2 4 2s4-.9 4-2V7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>}
function C(){return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 12V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v7" stroke="currentColor" strokeWidth="1.5"/><path d="M1 12h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>}
function M(){return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="2" y="1" width="12" height="14" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><path d="M5 5h6M5 8h6M5 11h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>}
function E(){return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="2" y="4" width="12" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><path d="M5 2v4M11 2v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>}
function N(){return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 12l3-4 3 3 2-3 3 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>}
function St(){return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="2.5" stroke="currentColor" strokeWidth="1.5"/><path d="M8 1v2M8 13v2M1 8h2M13 8h2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>}
