'use client'
// src/app/dashboard/student/exams/page.tsx
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import AuthGuard from '@/components/layout/AuthGuard'
import Sidebar from '@/components/layout/Sidebar'
import Header from '@/components/layout/Header'
import { examApi } from '@/lib/api'
import toast from 'react-hot-toast'
import { format, isAfter, isBefore } from 'date-fns'
import { fr } from 'date-fns/locale'

const NAV = [
  { label: 'Tableau de bord', href: '/dashboard/student', icon: <G /> },
  { label: 'Devoirs', href: '/dashboard/student/assignments', icon: <D /> },
  { label: 'Examens', href: '/dashboard/student/exams', icon: <E /> },
  { label: 'Mes notes', href: '/dashboard/student/grades', icon: <N /> },
  { label: 'Messages', href: '/chat', icon: <M /> },
]

export default function StudentExamsPage() {
  const router = useRouter()
  const [exams, setExams] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [starting, setStarting] = useState<string | null>(null)

  useEffect(() => {
    examApi.list({ limit: 20 })
      .then(r => setExams(r.data.data?.data ?? MOCK_EXAMS))
      .catch(() => setExams(MOCK_EXAMS))
      .finally(() => setLoading(false))
  }, [])

  const startExam = async (exam: any) => {
    setStarting(exam.id)
    try {
      const res = await examApi.startSession(exam.id)
      const session = res.data.data.session
      router.push(`/exam/${session.id}`)
    } catch {
      // Dev mode: navigate with mock session
      toast.success('Démarrage de l\'examen (mode démo)')
      router.push(`/exam/demo-session-${exam.id}`)
    } finally {
      setStarting(null)
    }
  }

  const getStatus = (exam: any) => {
    const now = new Date()
    const opens = new Date(exam.opens_at ?? Date.now() - 1000)
    const closes = new Date(exam.closes_at ?? Date.now() + 86400000)
    if (exam.session?.status === 'SUBMITTED' || exam.session?.status === 'AUTO_SUBMITTED') return 'done'
    if (isBefore(now, opens)) return 'upcoming'
    if (isAfter(now, closes)) return 'expired'
    return 'open'
  }

  return (
    <AuthGuard allowedRoles={['STUDENT']}>
      <div className="flex min-h-screen" style={{ background: 'var(--bg)' }}>
        <Sidebar items={NAV} color="#2D1B69" />
        <div className="flex-1 ml-64">
          <Header title="Mes examens" subtitle="Terminale A · 2024–2025" />
          <div className="p-7">
            {loading ? (
              <div className="grid gap-4">
                {[1, 2, 3].map(i => (
                  <div key={i} className="card h-24 animate-pulse bg-gray-100" />
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                {exams.map((exam, i) => {
                  const status = getStatus(exam)
                  const statusConfig = {
                    open: { label: 'Disponible', cls: 'badge-success', canStart: true },
                    upcoming: { label: 'À venir', cls: 'badge-info', canStart: false },
                    expired: { label: 'Terminé', cls: 'badge-neutral', canStart: false },
                    done: { label: 'Soumis', cls: 'badge-neutral', canStart: false },
                  }[status]

                  return (
                    <div key={exam.id ?? i} className="card flex items-center gap-5 hover:border-secondary/30 transition-all">
                      {/* Date */}
                      <div className="text-center min-w-[56px] bg-secondary/8 rounded-xl p-3">
                        <div className="text-2xl font-bold text-secondary leading-none">
                          {format(new Date(exam.opens_at ?? Date.now()), 'd')}
                        </div>
                        <div className="text-[10px] text-gray-400 uppercase mt-0.5">
                          {format(new Date(exam.opens_at ?? Date.now()), 'MMM', { locale: fr })}
                        </div>
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-semibold text-gray-900 text-sm">{exam.title ?? `Examen ${i + 1}`}</h3>
                          <span className={statusConfig.cls}>{statusConfig.label}</span>
                        </div>
                        <div className="text-xs text-gray-500 flex items-center gap-4">
                          <span>📚 {exam.subject?.name ?? 'Mathématiques'}</span>
                          <span>⏱ {exam.duration_min ?? 120} min</span>
                          <span>📊 {exam.total_points ?? 20} pts</span>
                          <span>❓ {exam._count?.questions ?? '7'} questions</span>
                        </div>
                        {exam.instructions && (
                          <div className="text-xs text-gray-400 mt-1 truncate">{exam.instructions}</div>
                        )}
                      </div>

                      {/* Score if done */}
                      {status === 'done' && exam.session?.score != null && (
                        <div className="text-center px-4">
                          <div className="text-2xl font-bold text-secondary">{exam.session.score}</div>
                          <div className="text-xs text-gray-400">/{exam.total_points ?? 20}</div>
                        </div>
                      )}

                      {/* Action */}
                      <div className="flex-shrink-0">
                        {statusConfig.canStart ? (
                          <button onClick={() => startExam(exam)} disabled={starting === exam.id}
                            className="btn-primary px-5 py-2.5">
                            {starting === exam.id ? (
                              <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                              </svg>
                            ) : 'Commencer →'}
                          </button>
                        ) : status === 'done' ? (
                          <span className="text-xs text-gray-400 font-medium">Soumis ✓</span>
                        ) : (
                          <span className="text-xs text-gray-400 font-medium">{status === 'upcoming' ? 'Pas encore ouvert' : 'Clôturé'}</span>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </AuthGuard>
  )
}

const MOCK_EXAMS = [
  { id: 'e1', title: 'Mathématiques — Partiel S1', duration_min: 120, total_points: 20, opens_at: new Date().toISOString(), closes_at: new Date(Date.now() + 7200000).toISOString(), subject: { name: 'Mathématiques' }, _count: { questions: 7 } },
  { id: 'e2', title: 'Physique-Chimie — Contrôle', duration_min: 90, total_points: 20, opens_at: new Date(Date.now() + 259200000).toISOString(), closes_at: new Date(Date.now() + 345600000).toISOString(), subject: { name: 'Physique-Chimie' }, _count: { questions: 5 } },
  { id: 'e3', title: 'Français — Dissertation', duration_min: 180, total_points: 20, opens_at: new Date(Date.now() + 777600000).toISOString(), closes_at: new Date(Date.now() + 864000000).toISOString(), subject: { name: 'Français' }, _count: { questions: 3 } },
]

function G() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="2" y="2" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.5"/><rect x="9" y="2" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.5"/><rect x="2" y="9" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.5"/><rect x="9" y="9" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.5"/></svg> }
function D() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="2" y="2" width="12" height="13" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><path d="M5 6h6M5 9h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg> }
function E() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="2" y="4" width="12" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><path d="M5 2v4M11 2v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg> }
function N() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 12L6 7l3 4 2-3 3 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg> }
function M() { return <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H5l-3 2V4z" stroke="currentColor" strokeWidth="1.5"/></svg> }
