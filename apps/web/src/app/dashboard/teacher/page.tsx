'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import AuthGuard from '@/components/layout/AuthGuard'
import Sidebar from '@/components/layout/Sidebar'
import Header from '@/components/layout/Header'
import { useAuthStore } from '@/store/auth.store'
import { classApi, assignmentApi, examApi } from '@/lib/api'

const NAV = [
  { label: 'Tableau de bord', href: '/dashboard/teacher',             icon: <G /> },
  { label: 'Mes classes',     href: '/dashboard/teacher/classes',      icon: <C /> },
  { label: 'Devoirs',         href: '/dashboard/teacher/assignments',  icon: <D /> },
  { label: 'Examens',         href: '/dashboard/teacher/exams',        icon: <E /> },
  { label: 'Notes',           href: '/dashboard/teacher/grades',       icon: <N /> },
  { label: 'Bulletins',       href: '/dashboard/teacher/bulletins',    icon: <B /> },
  { label: 'Messagerie',      href: '/chat',                           icon: <M /> },
]

export default function TeacherDashboard() {
  const { user, token } = useAuthStore()
  const [assignments, setAssignments] = useState<any[]>([])
  const [exams, setExams]             = useState<any[]>([])
  const [classes, setClasses]         = useState<any[]>([])
  const [toGrade, setToGrade]         = useState(0)
  const [loading, setLoading]         = useState(true)

  useEffect(() => {
    if (!token) { setLoading(false); return }
    Promise.allSettled([
      assignmentApi.list({ limit: 5 }),
      examApi.list({ limit: 5 }),
      classApi.list(),
    ]).then(([a, e, c]) => {
      const aData = a.status === 'fulfilled' ? (a.value.data?.data?.data ?? []) : []
      if (a.status === 'fulfilled') setAssignments(aData)
      if (e.status === 'fulfilled') setExams(e.value.data?.data?.data ?? [])
      if (c.status === 'fulfilled') {
        const cls = c.value.data?.data ?? []
        setClasses(cls)
      }
      // Compter les devoirs en attente de correction (soumissions sans note)
      const pending = aData.filter((x: any) => x._count?.submissions > 0).length
      setToGrade(pending)
    }).finally(() => setLoading(false))
  }, [token])

  return (
    <AuthGuard allowedRoles={['TEACHER']}>
      <div className="flex min-h-screen" style={{ background: 'var(--bg)' }}>
        <Sidebar items={NAV} />
        <div className="flex-1 ml-64 flex flex-col min-h-screen">
          <Header
            title={`Bonjour, ${user?.first_name ?? 'Professeur'} 👋`}
            subtitle={user?.school?.name}
          />
          <main className="flex-1 p-7">
            {/* KPIs */}
            <div className="grid grid-cols-4 gap-4 mb-7">
              {[
                { label: 'Mes classes',    value: loading ? '…' : classes.length.toString(),      icon: '🏫', color: '#1B4F6B' },
                { label: 'Devoirs actifs', value: loading ? '…' : assignments.length.toString(),  icon: '📝', color: '#C85C38' },
                { label: 'Examens',        value: loading ? '…' : exams.length.toString(),        icon: '📅', color: '#2E7D32' },
                { label: 'À corriger',     value: loading ? '…' : toGrade.toString(),             icon: '✏️', color: '#7B1FA2' },
              ].map(k => (
                <div key={k.label} className="card">
                  <div className="text-2xl mb-2">{k.icon}</div>
                  <div className="text-3xl font-bold mb-1" style={{ color: 'var(--text)' }}>{k.value}</div>
                  <div className="text-xs" style={{ color: 'var(--text2)' }}>{k.label}</div>
                </div>
              ))}
            </div>

            {/* Contenu vide — données réelles quand connecté */}
            <div className="grid grid-cols-2 gap-5">
              <div className="card">
                <h3 className="font-semibold text-sm mb-4" style={{ color: 'var(--text)' }}>Devoirs récents</h3>
                {loading ? (
                  <Loading />
                ) : assignments.length === 0 ? (
                  <Empty msg="Aucun devoir créé" link="/dashboard/teacher/assignments/new" action="Créer un devoir" />
                ) : (
                  <div className="space-y-2">
                    {assignments.slice(0, 4).map((a: any, i: number) => (
                      <div key={i} className="flex items-center gap-3 py-2 border-b" style={{ borderColor: 'var(--border)' }}>
                        <span className="text-sm font-medium flex-1" style={{ color: 'var(--text)' }}>{a.title}</span>
                        <span className="text-xs" style={{ color: 'var(--text3)' }}>{a.subject?.name}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="card">
                <h3 className="font-semibold text-sm mb-4" style={{ color: 'var(--text)' }}>Prochains examens</h3>
                {loading ? (
                  <Loading />
                ) : exams.length === 0 ? (
                  <Empty msg="Aucun examen programmé" link="/dashboard/teacher/exams/new" action="Créer un examen" />
                ) : (
                  <div className="space-y-2">
                    {exams.slice(0, 4).map((e: any, i: number) => (
                      <div key={i} className="flex items-center gap-3 py-2 border-b" style={{ borderColor: 'var(--border)' }}>
                        <span className="text-sm font-medium flex-1" style={{ color: 'var(--text)' }}>{e.title}</span>
                        <span className="text-xs" style={{ color: 'var(--text3)' }}>{e.type}</span>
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

function Loading() {
  return (
    <div className="flex items-center justify-center py-8">
      <div className="w-6 h-6 border-2 border-t-transparent rounded-full animate-spin"
        style={{ borderColor: 'var(--brand)', borderTopColor: 'transparent' }} />
    </div>
  )
}
function Empty({ msg, link, action }: { msg: string; link: string; action: string }) {
  return (
    <div className="text-center py-8">
      <p className="text-sm mb-3" style={{ color: 'var(--text2)' }}>{msg}</p>
      <Link href={link} className="btn-primary text-xs px-3 py-2">{action}</Link>
    </div>
  )
}

function G() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="1" y="1" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><rect x="9" y="1" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><rect x="1" y="9" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><rect x="9" y="9" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5"/></svg> }
function C() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 12V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v7" stroke="currentColor" strokeWidth="1.5"/><path d="M1 12h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg> }
function D() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="2" y="2" width="12" height="13" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><path d="M5 6h6M5 9h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg> }
function E() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="2" y="4" width="12" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><path d="M5 2v4M11 2v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg> }
function N() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 12l3-4 3 3 2-3 3 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg> }
function B() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="2" y="2" width="12" height="13" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><path d="M5 6h6M5 9h7M5 12h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg> }
function M() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H5l-3 2V4z" stroke="currentColor" strokeWidth="1.5"/></svg> }
