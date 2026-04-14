'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import AuthGuard from '@/components/layout/AuthGuard'
import Sidebar from '@/components/layout/Sidebar'
import Header from '@/components/layout/Header'
import { useAuthStore } from '@/store/auth.store'
import { examApi, subjectApi, classApi } from '@/lib/api'
import toast from 'react-hot-toast'

const NAV = [
  { label: 'Tableau de bord', href: '/dashboard/admin',          icon: <G /> },
  { label: 'Administration',  href: '/dashboard/admin/staff',    icon: <P /> },
  { label: 'Professeurs',     href: '/dashboard/admin/teachers', icon: <T /> },
  { label: 'Élèves',          href: '/dashboard/admin/students', icon: <S /> },
  { label: 'Classes',         href: '/dashboard/admin/classes',  icon: <C /> },
  { label: 'Matières',        href: '/dashboard/admin/subjects', icon: <M /> },
  { label: 'Examens',         href: '/dashboard/admin/exams',    icon: <E /> },
  { label: 'Notes',           href: '/dashboard/admin/grades',   icon: <N /> },
  { label: 'Paramètres',      href: '/dashboard/admin/settings', icon: <St /> },
]

const EXAM_TYPE_LABELS: Record<string, string> = {
  QCM:            'QCM',
  OPEN_QUESTIONS: 'Questions ouvertes',
  MIXED:          'Mixte',
  ORAL:           'Oral',
}

const STATUS_CONFIG: Record<string, { label: string; bg: string; color: string }> = {
  upcoming: { label: 'À venir',    bg: 'rgba(27,79,107,0.08)',  color: '#1B4F6B' },
  open:     { label: 'En cours',   bg: 'rgba(46,125,50,0.08)',  color: '#2E7D32' },
  closed:   { label: 'Terminé',    bg: 'rgba(136,135,128,0.1)', color: '#5F5E5A' },
}

function getExamStatus(exam: any) {
  const now = new Date()
  if (new Date(exam.opens_at) > now)  return 'upcoming'
  if (new Date(exam.closes_at) > now) return 'open'
  return 'closed'
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default function ExamsPage() {
  const { user } = useAuthStore()
  const [exams, setExams]         = useState<any[]>([])
  const [subjects, setSubjects]   = useState<any[]>([])
  const [classes, setClasses]     = useState<any[]>([])
  const [loading, setLoading]     = useState(true)
  const [showForm, setShowForm]   = useState(false)
  const [saving, setSaving]       = useState(false)
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [form, setForm] = useState({
    subject_id: '', class_id: '', title: '', type: 'QCM',
    duration_min: 60, opens_at: '', closes_at: '',
    instructions: '', total_points: 20, proctoring_enabled: true,
  })

  useEffect(() => {
    Promise.allSettled([
      examApi.list({ limit: 50 }),
      subjectApi.list(),
      classApi.list(),
    ]).then(([e, s, c]) => {
      if (e.status === 'fulfilled') setExams(e.value.data?.data?.data ?? [])
      if (s.status === 'fulfilled') setSubjects(s.value.data?.data ?? [])
      if (c.status === 'fulfilled') setClasses(c.value.data?.data ?? [])
    }).finally(() => setLoading(false))
  }, [])

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!form.subject_id || !form.title || !form.opens_at || !form.closes_at) {
      toast.error('Remplissez tous les champs obligatoires')
      return
    }
    setSaving(true)
    try {
      const res = await examApi.create(form)
      setExams(prev => [res.data.data, ...prev])
      setShowForm(false)
      setForm({ subject_id: '', class_id: '', title: '', type: 'QCM', duration_min: 60, opens_at: '', closes_at: '', instructions: '', total_points: 20, proctoring_enabled: true })
      toast.success('Examen créé avec succès')
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message ?? 'Erreur lors de la création')
    } finally {
      setSaving(false)
    }
  }

  const filtered = filterStatus === 'all'
    ? exams
    : exams.filter(ex => getExamStatus(ex) === filterStatus)

  const counts = {
    all:      exams.length,
    upcoming: exams.filter(ex => getExamStatus(ex) === 'upcoming').length,
    open:     exams.filter(ex => getExamStatus(ex) === 'open').length,
    closed:   exams.filter(ex => getExamStatus(ex) === 'closed').length,
  }

  return (
    <AuthGuard allowedRoles={['SCHOOL_DIRECTOR', 'SCHOOL_ADMIN', 'SUPER_ADMIN']}>
      <div className="flex min-h-screen" style={{ background: 'var(--bg)' }}>
        <Sidebar items={NAV} />
        <div className="flex-1 ml-64 flex flex-col min-h-screen">
          <Header title="Examens" subtitle={user?.school?.name} />
          <main className="flex-1 p-7">

            {/* Barre d'outils */}
            <div className="flex items-center justify-between mb-6">
              <div className="flex gap-2">
                {(['all', 'upcoming', 'open', 'closed'] as const).map(s => (
                  <button key={s} onClick={() => setFilterStatus(s)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
                    style={{
                      background: filterStatus === s ? 'var(--brand)' : 'var(--card)',
                      color: filterStatus === s ? '#fff' : 'var(--text2)',
                      border: `0.5px solid ${filterStatus === s ? 'var(--brand)' : 'var(--border)'}`,
                    }}>
                    {s === 'all' ? 'Tous' : STATUS_CONFIG[s].label}
                    <span className="ml-1.5 opacity-70">{counts[s]}</span>
                  </button>
                ))}
              </div>
              <button onClick={() => setShowForm(true)}
                className="btn-primary flex items-center gap-2 px-4 py-2 text-sm">
                <span style={{ fontSize: 16 }}>+</span> Nouvel examen
              </button>
            </div>

            {/* Modal création */}
            {showForm && (
              <div className="fixed inset-0 z-50 flex items-center justify-center"
                style={{ background: 'rgba(0,0,0,0.4)' }}
                onClick={e => { if (e.target === e.currentTarget) setShowForm(false) }}>
                <div className="card w-full max-w-lg p-6" style={{ maxHeight: '90vh', overflowY: 'auto' }}>
                  <div className="flex items-center justify-between mb-5">
                    <h2 className="font-semibold text-base" style={{ color: 'var(--text)' }}>Créer un examen</h2>
                    <button onClick={() => setShowForm(false)} style={{ color: 'var(--text3)', fontSize: 20, lineHeight: 1 }}>×</button>
                  </div>
                  <form onSubmit={handleCreate} className="space-y-4">
                    <div>
                      <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text2)' }}>Titre *</label>
                      <input className="input w-full" placeholder="Ex: Contrôle de mathématiques T1"
                        value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} required />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text2)' }}>Matière *</label>
                        <select className="input w-full" value={form.subject_id}
                          onChange={e => setForm(f => ({ ...f, subject_id: e.target.value }))} required>
                          <option value="">Choisir...</option>
                          {subjects.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text2)' }}>Classe</label>
                        <select className="input w-full" value={form.class_id}
                          onChange={e => setForm(f => ({ ...f, class_id: e.target.value }))}>
                          <option value="">Toutes les classes</option>
                          {classes.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text2)' }}>Type</label>
                        <select className="input w-full" value={form.type}
                          onChange={e => setForm(f => ({ ...f, type: e.target.value }))}>
                          {Object.entries(EXAM_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text2)' }}>Durée (min) *</label>
                        <input type="number" className="input w-full" min={5} max={480}
                          value={form.duration_min}
                          onChange={e => setForm(f => ({ ...f, duration_min: parseInt(e.target.value) }))} required />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text2)' }}>Ouverture *</label>
                        <input type="datetime-local" className="input w-full"
                          value={form.opens_at} onChange={e => setForm(f => ({ ...f, opens_at: e.target.value }))} required />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text2)' }}>Fermeture *</label>
                        <input type="datetime-local" className="input w-full"
                          value={form.closes_at} onChange={e => setForm(f => ({ ...f, closes_at: e.target.value }))} required />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text2)' }}>Barème total</label>
                      <input type="number" className="input w-full" min={1} max={100}
                        value={form.total_points}
                        onChange={e => setForm(f => ({ ...f, total_points: parseFloat(e.target.value) }))} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text2)' }}>Instructions (optionnel)</label>
                      <textarea className="input w-full" rows={3} placeholder="Consignes pour les étudiants..."
                        value={form.instructions}
                        onChange={e => setForm(f => ({ ...f, instructions: e.target.value }))} />
                    </div>
                    <div className="flex items-center gap-2">
                      <input type="checkbox" id="proctoring" checked={form.proctoring_enabled}
                        onChange={e => setForm(f => ({ ...f, proctoring_enabled: e.target.checked }))} />
                      <label htmlFor="proctoring" className="text-sm" style={{ color: 'var(--text2)' }}>
                        Activer la surveillance anti-triche
                      </label>
                    </div>
                    <div className="flex gap-3 pt-2">
                      <button type="button" onClick={() => setShowForm(false)}
                        className="flex-1 py-2 rounded-lg text-sm border" style={{ borderColor: 'var(--border)', color: 'var(--text2)' }}>
                        Annuler
                      </button>
                      <button type="submit" disabled={saving} className="flex-1 btn-primary py-2 text-sm">
                        {saving ? 'Création...' : 'Créer l\'examen'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* Liste des examens */}
            {loading ? (
              <div className="flex justify-center py-16">
                <div className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin"
                  style={{ borderColor: 'var(--brand)', borderTopColor: 'transparent' }} />
              </div>
            ) : filtered.length === 0 ? (
              <div className="card p-12 text-center">
                <div className="text-4xl mb-3" style={{ fontSize: 40 }}>📝</div>
                <h3 className="font-semibold mb-2" style={{ color: 'var(--text)' }}>
                  {filterStatus === 'all' ? 'Aucun examen créé' : `Aucun examen ${STATUS_CONFIG[filterStatus]?.label.toLowerCase()}`}
                </h3>
                <p className="text-sm mb-4" style={{ color: 'var(--text2)' }}>
                  Créez votre premier examen en cliquant sur le bouton ci-dessus.
                </p>
                <button onClick={() => setShowForm(true)} className="btn-primary px-4 py-2 text-sm">
                  Créer un examen
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {filtered.map((exam: any) => {
                  const status = getExamStatus(exam)
                  const cfg = STATUS_CONFIG[status]
                  return (
                    <div key={exam.id} className="card flex items-center gap-4 px-5 py-4 hover:shadow-sm transition-all">
                      {/* Icône type */}
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                        style={{ background: 'rgba(27,79,107,0.08)' }}>
                        <span style={{ fontSize: 18 }}>📝</span>
                      </div>

                      {/* Infos principales */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="font-semibold text-sm truncate" style={{ color: 'var(--text)' }}>
                            {exam.title}
                          </span>
                          <span className="text-xs px-2 py-0.5 rounded-full flex-shrink-0"
                            style={{ background: cfg.bg, color: cfg.color }}>
                            {cfg.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-xs" style={{ color: 'var(--text3)' }}>
                          <span>{exam.subject?.name}</span>
                          <span>·</span>
                          <span>{EXAM_TYPE_LABELS[exam.type] ?? exam.type}</span>
                          <span>·</span>
                          <span>{exam.duration_min} min</span>
                          {exam.proctoring_enabled && (
                            <>
                              <span>·</span>
                              <span style={{ color: '#2E7D32' }}>Surveillé</span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Dates */}
                      <div className="text-right hidden md:block flex-shrink-0">
                        <div className="text-xs font-medium" style={{ color: 'var(--text2)' }}>
                          {formatDate(exam.opens_at)}
                        </div>
                        <div className="text-xs" style={{ color: 'var(--text3)' }}>
                          → {formatDate(exam.closes_at)}
                        </div>
                      </div>

                      {/* Stats sessions */}
                      {exam._count && (
                        <div className="text-right flex-shrink-0 hidden lg:block">
                          <div className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                            {exam._count.sessions}
                          </div>
                          <div className="text-xs" style={{ color: 'var(--text3)' }}>sessions</div>
                        </div>
                      )}

                      {/* Actions */}
                      <div className="flex gap-2 flex-shrink-0">
                        {status === 'open' && (
                          <Link href={`/dashboard/admin/exams/${exam.id}/live`}
                            className="text-xs px-3 py-1.5 rounded-lg font-medium"
                            style={{ background: 'rgba(46,125,50,0.1)', color: '#2E7D32' }}>
                            Surveiller
                          </Link>
                        )}
                        <Link href={`/dashboard/admin/exams/${exam.id}`}
                          className="text-xs px-3 py-1.5 rounded-lg font-medium"
                          style={{ background: 'var(--secondary-lt)', color: 'var(--secondary)' }}>
                          Détails
                        </Link>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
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
