'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import AuthGuard from '@/components/layout/AuthGuard'
import Sidebar from '@/components/layout/Sidebar'
import Header from '@/components/layout/Header'
import { useAuthStore } from '@/store/auth.store'
import { examApi, assignmentApi, gradeApi, channelApi } from '@/lib/api'

const NAV = [
  { label: 'Tableau de bord', href: '/dashboard/student',             icon: <G /> },
  { label: 'Mes cours',       href: '/dashboard/student/courses',     icon: <C /> },
  { label: 'Devoirs',         href: '/dashboard/student/assignments', icon: <D /> },
  { label: 'Examens',         href: '/dashboard/student/exams',       icon: <E /> },
  { label: 'Mes notes',       href: '/dashboard/student/grades',      icon: <N /> },
  { label: 'Bulletins',       href: '/dashboard/student/bulletins',   icon: <B /> },
  { label: 'Messagerie',      href: '/chat',                          icon: <M /> },
]

export default function StudentDashboard() {
  const { user, token } = useAuthStore()
  const [exams, setExams]           = useState<any[]>([])
  const [assignments, setAssignments] = useState<any[]>([])
  const [subjectCount, setSubjectCount] = useState(0)
  const [unreadCount, setUnreadCount]   = useState(0)
  const [loading, setLoading]       = useState(true)

  useEffect(() => {
    if (!token) { setLoading(false); return }
    Promise.allSettled([
      examApi.list({ limit: 5 }),
      assignmentApi.list({ limit: 5 }),
      gradeApi.list({ limit: 100 }),
      channelApi.list(),
    ]).then(([e, a, g, ch]) => {
      if (e.status === 'fulfilled') setExams(e.value.data?.data?.data ?? [])
      if (a.status === 'fulfilled') setAssignments(a.value.data?.data?.data ?? [])
      if (g.status === 'fulfilled') {
        // Compter le nombre de matières distinctes dans les notes
        const grades = g.value.data?.data ?? []
        const uniqueSubjects = new Set(grades.map((gr: any) => gr.subject_id))
        setSubjectCount(uniqueSubjects.size)
      }
      if (ch.status === 'fulfilled') {
        // Compter les canaux avec des messages non lus (last_read < dernier message)
        const channels = ch.value.data?.data ?? []
        const unread = channels.filter((c: any) => c.unread_count > 0).length
        setUnreadCount(unread)
      }
    }).finally(() => setLoading(false))
  }, [token])

  return (
    <AuthGuard allowedRoles={['STUDENT']}>
      <div className="flex min-h-screen" style={{ background: 'var(--bg)' }}>
        <Sidebar items={NAV} />
        <div className="flex-1 ml-64 flex flex-col min-h-screen">
          <Header
            title={`Bonjour, ${user?.first_name ?? 'Étudiant'} 👋`}
            subtitle={user?.school?.name}
          />
          <main className="flex-1 p-7">

            {/* KPIs */}
            <div className="grid grid-cols-4 gap-4 mb-7">
              {[
                { label: 'Examens à venir',   value: loading ? '…' : exams.length.toString(),         icon: '📅', color: '#1B4F6B' },
                { label: 'Devoirs à rendre',  value: loading ? '…' : assignments.length.toString(),   icon: '📝', color: '#C85C38' },
                { label: 'Mes matières',      value: loading ? '…' : subjectCount.toString(),         icon: '📚', color: '#2E7D32' },
                { label: 'Messages non lus',  value: loading ? '…' : unreadCount.toString(),          icon: '💬', color: '#7B1FA2' },
              ].map(k => (
                <div key={k.label} className="card">
                  <div className="text-2xl mb-2">{k.icon}</div>
                  <div className="text-3xl font-bold mb-1" style={{ color: 'var(--text)' }}>{k.value}</div>
                  <div className="text-xs" style={{ color: 'var(--text2)' }}>{k.label}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-5">
              <div className="card">
                <h3 className="font-semibold text-sm mb-4" style={{ color: 'var(--text)' }}>Prochains examens</h3>
                {loading ? <Spinner /> : exams.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-sm" style={{ color: 'var(--text2)' }}>Aucun examen programmé pour le moment</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {exams.map((e: any, i: number) => (
                      <div key={i} className="flex items-center justify-between py-2 border-b" style={{ borderColor: 'var(--border)' }}>
                        <div>
                          <div className="text-sm font-medium" style={{ color: 'var(--text)' }}>{e.title}</div>
                          <div className="text-xs" style={{ color: 'var(--text3)' }}>{e.duration_min} min</div>
                        </div>
                        <Link href={`/exam/${e.id}`} className="text-xs px-2 py-1 rounded-lg" style={{ background: 'var(--secondary-lt)', color: 'var(--secondary)' }}>
                          Accéder
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="card">
                <h3 className="font-semibold text-sm mb-4" style={{ color: 'var(--text)' }}>Devoirs à rendre</h3>
                {loading ? <Spinner /> : assignments.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-sm" style={{ color: 'var(--text2)' }}>Aucun devoir à rendre pour le moment</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {assignments.map((a: any, i: number) => (
                      <div key={i} className="flex items-center justify-between py-2 border-b" style={{ borderColor: 'var(--border)' }}>
                        <div>
                          <div className="text-sm font-medium" style={{ color: 'var(--text)' }}>{a.title}</div>
                          <div className="text-xs" style={{ color: 'var(--text3)' }}>{a.subject?.name}</div>
                        </div>
                        <span className="badge-warning">À rendre</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

          </main>
        </div>
      </div>
    </AuthGuard>
  )
}

function Spinner() {
  return (
    <div className="flex justify-center py-8">
      <div className="w-6 h-6 border-2 border-t-transparent rounded-full animate-spin"
        style={{ borderColor: 'var(--brand)', borderTopColor: 'transparent' }} />
    </div>
  )
}

function G() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="1" y="1" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><rect x="9" y="1" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><rect x="1" y="9" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><rect x="9" y="9" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5"/></svg> }
function C() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="2" y="1" width="12" height="14" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><path d="M5 5h6M5 8h6M5 11h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg> }
function D() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="2" y="2" width="12" height="13" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><path d="M5 6h6M5 9h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg> }
function E() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="2" y="4" width="12" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><path d="M5 2v4M11 2v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg> }
function N() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 12l3-4 3 3 2-3 3 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg> }
function B() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="2" y="2" width="12" height="13" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><path d="M5 6h6M5 9h7M5 12h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg> }
function M() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H5l-3 2V4z" stroke="currentColor" strokeWidth="1.5"/></svg> }
