'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import AuthGuard from '@/components/layout/AuthGuard'
import Sidebar from '@/components/layout/Sidebar'
import Header from '@/components/layout/Header'
import { useAuthStore } from '@/store/auth.store'
import axios from 'axios'

const NAV = [
  { label: 'Tableau de bord', href: '/dashboard/admin', icon: <GridIcon /> },
  { label: 'Administration',  href: '/dashboard/admin/staff', icon: <PeopleIcon /> },
  { label: 'Professeurs',     href: '/dashboard/admin/teachers', icon: <TeacherIcon /> },
  { label: 'Élèves',          href: '/dashboard/admin/students', icon: <StudentIcon /> },
  { label: 'Classes',         href: '/dashboard/admin/classes', icon: <ClassIcon /> },
  { label: 'Matières',        href: '/dashboard/admin/subjects', icon: <SubjectIcon /> },
  { label: 'Examens',         href: '/dashboard/admin/exams', icon: <ExamIcon /> },
  { label: 'Notes',           href: '/dashboard/admin/grades', icon: <GradeIcon /> },
  { label: 'Messagerie',      href: '/chat', icon: <ChatIcon /> },
  { label: 'Paramètres',      href: '/dashboard/admin/settings', icon: <SettingsIcon /> },
]

export default function AdminDashboard() {
  const { user, token } = useAuthStore()
  const [stats, setStats] = useState({ students: 0, teachers: 0, classes: 0, exams: 0 })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user?.school?.id || !token) { setLoading(false); return }
    axios.get(`/api/schools/${user.school.id}/stats`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => setStats(r.data.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [user, token])

  const kpis = [
    { label: 'Élèves inscrits', value: stats.students, icon: '🎓', color: '#1B4F6B', bg: 'rgba(27,79,107,0.08)', link: '/dashboard/admin/students' },
    { label: 'Professeurs',     value: stats.teachers, icon: '👨‍🏫', color: '#2E7D32', bg: 'rgba(46,125,50,0.08)',  link: '/dashboard/admin/teachers' },
    { label: 'Classes',         value: stats.classes,  icon: '🏫', color: '#C85C38', bg: 'rgba(200,92,56,0.08)', link: '/dashboard/admin/classes' },
    { label: 'Examens actifs',  value: stats.exams,    icon: '📝', color: '#7B1FA2', bg: 'rgba(123,31,162,0.08)', link: '/dashboard/admin/exams' },
  ]

  const quickActions = [
    { label: 'Ajouter un professeur', href: '/dashboard/admin/teachers/new', icon: '👨‍🏫', color: 'var(--secondary)' },
    { label: 'Inscrire un élève',     href: '/dashboard/admin/students/new',  icon: '🎓', color: 'var(--brand)' },
    { label: 'Créer une classe',      href: '/dashboard/admin/classes/new',   icon: '🏫', color: '#2E7D32' },
    { label: 'Gérer les rôles',       href: '/dashboard/admin/staff/roles',   icon: '🔐', color: '#7B1FA2' },
  ]

  return (
    <AuthGuard allowedRoles={['SCHOOL_DIRECTOR', 'SCHOOL_ADMIN', 'SUPER_ADMIN']}>
      <div className="flex min-h-screen" style={{ background: 'var(--bg)' }}>
        <Sidebar items={NAV} />
        <div className="flex-1 ml-64 flex flex-col min-h-screen">
          <Header
            title={`Bonjour, ${user?.first_name ?? ''} ${user?.last_name ?? ''} 👋`}
            subtitle={user?.school?.name ?? 'Tableau de bord administrateur'}
          />
          <main className="flex-1 p-7">

            {/* KPIs */}
            <div className="grid grid-cols-4 gap-4 mb-7">
              {kpis.map(k => (
                <Link key={k.label} href={k.link} className="card hover:scale-[1.02] transition-transform cursor-pointer block">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl mb-3"
                    style={{ background: k.bg }}>
                    {k.icon}
                  </div>
                  <div className="text-3xl font-bold mb-1" style={{ color: 'var(--text)' }}>
                    {loading ? <span className="text-xl" style={{ color: 'var(--text3)' }}>—</span> : k.value}
                  </div>
                  <div className="text-xs font-medium" style={{ color: 'var(--text2)' }}>{k.label}</div>
                </Link>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-5">
              {/* Actions rapides */}
              <div className="card">
                <h3 className="font-semibold text-sm mb-4" style={{ color: 'var(--text)' }}>Actions rapides</h3>
                <div className="space-y-2">
                  {quickActions.map(a => (
                    <Link key={a.label} href={a.href}
                      className="flex items-center gap-3 px-3 py-3 rounded-lg text-sm transition-all border"
                      style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                      onMouseEnter={e => (e.currentTarget as HTMLElement).style.borderColor = a.color}
                      onMouseLeave={e => (e.currentTarget as HTMLElement).style.borderColor = 'var(--border)'}
                    >
                      <span className="text-base">{a.icon}</span>
                      <span className="flex-1">{a.label}</span>
                      <span style={{ color: a.color }}>→</span>
                    </Link>
                  ))}
                </div>
              </div>

              {/* Infos établissement */}
              <div className="card col-span-2">
                <h3 className="font-semibold text-sm mb-4" style={{ color: 'var(--text)' }}>Votre établissement</h3>
                {user?.school ? (
                  <div className="space-y-3">
                    <Row label="Établissement" value={user.school.name} />
                    <Row label="Sous-domaine" value={`${user.school.subdomain}.acadix.bj`} />
                    <Row label="Votre rôle" value={user.role === 'SCHOOL_DIRECTOR' ? 'Directeur (accès total)' : 'Administrateur'} />
                    <Row label="Email" value={user.email ?? '—'} />
                    <div className="pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
                      <div className="p-3 rounded-lg text-xs" style={{ background: 'rgba(46,125,50,0.08)', color: '#2E7D32' }}>
                        ✅ Votre plateforme est active. Commencez par créer des classes, puis invitez vos professeurs et élèves.
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm" style={{ color: 'var(--text2)' }}>Chargement...</p>
                )}
              </div>
            </div>

          </main>
        </div>
      </div>
    </AuthGuard>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-2 border-b" style={{ borderColor: 'var(--border)' }}>
      <span className="text-xs font-medium" style={{ color: 'var(--text2)' }}>{label}</span>
      <span className="text-sm font-medium" style={{ color: 'var(--text)' }}>{value}</span>
    </div>
  )
}

function GridIcon()    { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="1" y="1" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><rect x="9" y="1" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><rect x="1" y="9" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><rect x="9" y="9" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5"/></svg> }
function PeopleIcon()  { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="6" cy="5" r="2.5" stroke="currentColor" strokeWidth="1.5"/><path d="M1 13c0-2.76 2.24-5 5-5s5 2.24 5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/><circle cx="12" cy="5" r="2" stroke="currentColor" strokeWidth="1.5"/><path d="M14 12.5a4 4 0 0 0-3-1.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg> }
function TeacherIcon() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="1" y="2" width="14" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><path d="M5 15h6M8 12v3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/><path d="M4 6h8M4 8.5h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg> }
function StudentIcon() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M8 2l6 3-6 3-6-3 6-3z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/><path d="M4 7v4c0 1.1 1.8 2 4 2s4-.9 4-2V7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/><path d="M14 5v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg> }
function ClassIcon()   { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 12V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v7" stroke="currentColor" strokeWidth="1.5"/><path d="M1 12h14M6 4V3M10 4V3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg> }
function SubjectIcon() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="2" y="1" width="12" height="14" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><path d="M5 5h6M5 8h6M5 11h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg> }
function ExamIcon()    { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="2" y="2" width="12" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><path d="M5 6l2 2 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/><path d="M5 10h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg> }
function GradeIcon()   { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 12l3-4 3 3 2.5-4L14 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg> }
function ChatIcon()    { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H5l-3 2V3z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/></svg> }
function SettingsIcon(){ return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="2.5" stroke="currentColor" strokeWidth="1.5"/><path d="M8 1v2M8 13v2M1 8h2M13 8h2M3.05 3.05l1.41 1.41M11.54 11.54l1.41 1.41M3.05 12.95l1.41-1.41M11.54 4.46l1.41-1.41" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg> }
