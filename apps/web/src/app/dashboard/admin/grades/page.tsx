'use client'
import { useEffect, useState } from 'react'
import AuthGuard from '@/components/layout/AuthGuard'
import Sidebar from '@/components/layout/Sidebar'
import Header from '@/components/layout/Header'
import { useAuthStore } from '@/store/auth.store'
import { classApi, subjectApi, userApi, gradeApi, bulletinApi } from '@/lib/api'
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

const TERMS = ['T1', 'T2', 'T3']
const GRADE_TYPES = ['HOMEWORK','QUIZ','MIDTERM','FINAL','PROJECT','PARTICIPATION']
const GRADE_TYPE_LABELS: Record<string,string> = {
  HOMEWORK:'Devoir', QUIZ:'Quiz', MIDTERM:'Contrôle', FINAL:'Examen final', PROJECT:'Projet', PARTICIPATION:'Participation'
}

export default function GradesPage() {
  const { user } = useAuthStore()
  const [classes, setClasses]   = useState<any[]>([])
  const [subjects, setSubjects] = useState<any[]>([])
  const [students, setStudents] = useState<any[]>([])
  const [grades, setGrades]     = useState<any[]>([])
  const [selClass, setSelClass]   = useState('')
  const [selSubject, setSelSubject] = useState('')
  const [selTerm, setSelTerm]     = useState('T1')
  const [loading, setLoading]   = useState(false)
  const [saving, setSaving]     = useState(false)
  const [generating, setGenerating] = useState(false)
  // inline edit map: studentId -> { value, type }
  const [edits, setEdits] = useState<Record<string, { value: string; type: string }>>({})
  const [showAddForm, setShowAddForm] = useState(false)
  const [newGrade, setNewGrade] = useState({ student_id: '', subject_id: '', value: '', type: 'HOMEWORK', comment: '' })

  useEffect(() => {
    Promise.allSettled([classApi.list(), subjectApi.list()]).then(([c, s]) => {
      if (c.status === 'fulfilled') setClasses(c.value.data?.data ?? [])
      if (s.status === 'fulfilled') setSubjects(s.value.data?.data ?? [])
    })
  }, [])

  useEffect(() => {
    if (!selClass) { setStudents([]); setGrades([]); return }
    setLoading(true)
    Promise.allSettled([
      userApi.list({ role: 'STUDENT', class_id: selClass }),
      gradeApi.list({ class_id: selClass, term: selTerm, subject_id: selSubject || undefined }),
    ]).then(([st, gr]) => {
      if (st.status === 'fulfilled') setStudents(st.value.data?.data?.data ?? [])
      if (gr.status === 'fulfilled') setGrades(gr.value.data?.data ?? [])
    }).finally(() => setLoading(false))
  }, [selClass, selTerm, selSubject])

  function getStudentGrade(studentId: string, subjectId: string) {
    return grades.find(g => g.student_id === studentId && g.subject_id === subjectId)
  }

  function avg(studentId: string) {
    const sg = grades.filter(g => g.student_id === studentId)
    if (!sg.length) return null
    const total = sg.reduce((s, g) => s + g.value, 0)
    return (total / sg.length).toFixed(2)
  }

  async function handleSaveGrade(studentId: string) {
    const edit = edits[studentId]
    if (!edit || !selSubject) return
    const val = parseFloat(edit.value)
    if (isNaN(val) || val < 0 || val > 20) { toast.error('Note invalide (0-20)'); return }
    setSaving(true)
    try {
      await gradeApi.create({
        student_id: studentId, subject_id: selSubject,
        value: val, type: edit.type, term: selTerm, max_value: 20,
      })
      const res = await gradeApi.list({ class_id: selClass, term: selTerm, subject_id: selSubject || undefined })
      setGrades(res.data?.data ?? [])
      setEdits(e => { const n = { ...e }; delete n[studentId]; return n })
      toast.success('Note enregistrée')
    } catch { toast.error('Erreur lors de la sauvegarde') }
    finally { setSaving(false) }
  }

  async function handleAddGrade(e: React.FormEvent) {
    e.preventDefault()
    const val = parseFloat(newGrade.value)
    if (!newGrade.student_id || !newGrade.subject_id || isNaN(val)) {
      toast.error('Remplissez tous les champs'); return
    }
    setSaving(true)
    try {
      await gradeApi.create({ ...newGrade, value: val, term: selTerm, max_value: 20 })
      const res = await gradeApi.list({ class_id: selClass, term: selTerm })
      setGrades(res.data?.data ?? [])
      setNewGrade({ student_id: '', subject_id: '', value: '', type: 'HOMEWORK', comment: '' })
      setShowAddForm(false)
      toast.success('Note ajoutée')
    } catch { toast.error('Erreur lors de l\'ajout') }
    finally { setSaving(false) }
  }

  async function handleGenerateBulletins() {
    if (!selClass || !selTerm) { toast.error('Sélectionnez une classe et un trimestre'); return }
    const cls = classes.find(c => c.id === selClass)
    if (!cls?.academic_year_id) { toast.error('Année académique introuvable pour cette classe'); return }
    setGenerating(true)
    try {
      const res = await bulletinApi.generate({ class_id: selClass, academic_year_id: cls.academic_year_id, term: selTerm })
      toast.success(`${res.data?.data?.succeeded ?? 0} bulletins générés avec succès`)
    } catch { toast.error('Erreur lors de la génération des bulletins') }
    finally { setGenerating(false) }
  }

  const displaySubjects = selSubject ? subjects.filter(s => s.id === selSubject) : subjects

  return (
    <AuthGuard allowedRoles={['SCHOOL_DIRECTOR', 'SCHOOL_ADMIN', 'SUPER_ADMIN']}>
      <div className="flex min-h-screen" style={{ background: 'var(--bg)' }}>
        <Sidebar items={NAV} />
        <div className="flex-1 ml-64 flex flex-col min-h-screen">
          <Header title="Notes & Bulletins" subtitle={user?.school?.name} />
          <main className="flex-1 p-7">

            {/* Filtres */}
            <div className="card p-4 mb-6 flex flex-wrap gap-3 items-end">
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text2)' }}>Classe</label>
                <select className="input" style={{ minWidth: 160 }} value={selClass} onChange={e => setSelClass(e.target.value)}>
                  <option value="">Choisir une classe...</option>
                  {classes.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text2)' }}>Trimestre</label>
                <select className="input" value={selTerm} onChange={e => setSelTerm(e.target.value)}>
                  {TERMS.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text2)' }}>Matière</label>
                <select className="input" style={{ minWidth: 160 }} value={selSubject} onChange={e => setSelSubject(e.target.value)}>
                  <option value="">Toutes les matières</option>
                  {subjects.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="flex gap-2 ml-auto">
                <button onClick={() => setShowAddForm(v => !v)}
                  className="px-3 py-2 text-sm rounded-lg border font-medium"
                  style={{ borderColor: 'var(--border)', color: 'var(--text2)', background: 'var(--card)' }}>
                  + Ajouter une note
                </button>
                <button onClick={handleGenerateBulletins} disabled={!selClass || generating}
                  className="btn-primary px-4 py-2 text-sm flex items-center gap-2">
                  {generating ? '...' : '📄'} Générer les bulletins
                </button>
              </div>
            </div>

            {/* Formulaire ajout note rapide */}
            {showAddForm && (
              <div className="card p-5 mb-5">
                <h3 className="font-semibold text-sm mb-4" style={{ color: 'var(--text)' }}>Ajouter une note</h3>
                <form onSubmit={handleAddGrade} className="flex flex-wrap gap-3 items-end">
                  <div>
                    <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text2)' }}>Élève</label>
                    <select className="input" style={{ minWidth: 180 }} value={newGrade.student_id}
                      onChange={e => setNewGrade(f => ({ ...f, student_id: e.target.value }))} required>
                      <option value="">Choisir...</option>
                      {students.map((s: any) => <option key={s.id} value={s.id}>{s.last_name} {s.first_name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text2)' }}>Matière</label>
                    <select className="input" style={{ minWidth: 160 }} value={newGrade.subject_id}
                      onChange={e => setNewGrade(f => ({ ...f, subject_id: e.target.value }))} required>
                      <option value="">Choisir...</option>
                      {subjects.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text2)' }}>Note /20</label>
                    <input type="number" className="input" style={{ width: 80 }} min={0} max={20} step={0.25}
                      placeholder="0-20" value={newGrade.value}
                      onChange={e => setNewGrade(f => ({ ...f, value: e.target.value }))} required />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text2)' }}>Type</label>
                    <select className="input" value={newGrade.type}
                      onChange={e => setNewGrade(f => ({ ...f, type: e.target.value }))}>
                      {GRADE_TYPES.map(t => <option key={t} value={t}>{GRADE_TYPE_LABELS[t]}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text2)' }}>Commentaire</label>
                    <input className="input" style={{ minWidth: 160 }} placeholder="Optionnel"
                      value={newGrade.comment} onChange={e => setNewGrade(f => ({ ...f, comment: e.target.value }))} />
                  </div>
                  <button type="submit" disabled={saving} className="btn-primary px-4 py-2 text-sm">
                    {saving ? '...' : 'Enregistrer'}
                  </button>
                </form>
              </div>
            )}

            {/* Grille de notes */}
            {!selClass ? (
              <div className="card p-12 text-center">
                <div style={{ fontSize: 40 }} className="mb-3">📊</div>
                <p className="text-sm font-medium" style={{ color: 'var(--text2)' }}>Sélectionnez une classe pour afficher les notes</p>
              </div>
            ) : loading ? (
              <div className="flex justify-center py-16">
                <div className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin"
                  style={{ borderColor: 'var(--brand)', borderTopColor: 'transparent' }} />
              </div>
            ) : students.length === 0 ? (
              <div className="card p-12 text-center">
                <p className="text-sm" style={{ color: 'var(--text2)' }}>Aucun élève dans cette classe</p>
              </div>
            ) : (
              <div className="card overflow-hidden">
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg)' }}>
                        <th style={{ padding: '10px 16px', textAlign: 'left', color: 'var(--text2)', fontWeight: 500, minWidth: 180 }}>Élève</th>
                        {displaySubjects.slice(0, 8).map((s: any) => (
                          <th key={s.id} style={{ padding: '10px 12px', textAlign: 'center', color: 'var(--text2)', fontWeight: 500, minWidth: 110 }}>
                            <div>{s.name}</div>
                            {s.coefficient > 1 && <div style={{ fontSize: 10, color: 'var(--text3)' }}>coef. {s.coefficient}</div>}
                          </th>
                        ))}
                        <th style={{ padding: '10px 16px', textAlign: 'center', color: 'var(--text2)', fontWeight: 500 }}>Moyenne</th>
                      </tr>
                    </thead>
                    <tbody>
                      {students.map((st: any, i: number) => (
                        <tr key={st.id} style={{ borderBottom: '0.5px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg)' }}>
                          <td style={{ padding: '10px 16px', color: 'var(--text)', fontWeight: 500 }}>
                            {st.last_name} {st.first_name}
                          </td>
                          {displaySubjects.slice(0, 8).map((sub: any) => {
                            const g = getStudentGrade(st.id, sub.id)
                            const editing = edits[st.id + sub.id]
                            return (
                              <td key={sub.id} style={{ padding: '6px 8px', textAlign: 'center' }}>
                                {editing ? (
                                  <div className="flex items-center gap-1 justify-center">
                                    <input type="number" min={0} max={20} step={0.25} autoFocus
                                      style={{ width: 52, textAlign: 'center', fontSize: 13, padding: '2px 4px', border: '1px solid var(--brand)', borderRadius: 6, background: 'var(--card)', color: 'var(--text)' }}
                                      value={editing.value}
                                      onChange={e => setEdits(prev => ({ ...prev, [st.id + sub.id]: { ...editing, value: e.target.value } }))}
                                      onKeyDown={e => { if (e.key === 'Enter') handleSaveGrade(st.id + sub.id) }} />
                                    <button onClick={() => handleSaveGrade(st.id + sub.id)}
                                      style={{ fontSize: 10, padding: '2px 6px', borderRadius: 4, background: '#2E7D32', color: '#fff', border: 'none', cursor: 'pointer' }}>
                                      ✓
                                    </button>
                                    <button onClick={() => setEdits(e => { const n = {...e}; delete n[st.id + sub.id]; return n })}
                                      style={{ fontSize: 10, padding: '2px 6px', borderRadius: 4, background: 'var(--border)', color: 'var(--text2)', border: 'none', cursor: 'pointer' }}>
                                      ✕
                                    </button>
                                  </div>
                                ) : (
                                  <div onClick={() => setEdits(prev => ({ ...prev, [st.id + sub.id]: { value: g ? String(g.value) : '', type: g?.type ?? 'HOMEWORK' } }))}
                                    style={{ cursor: 'pointer', padding: '4px 8px', borderRadius: 6, display: 'inline-block', minWidth: 40,
                                      background: g ? (g.value >= 10 ? 'rgba(46,125,50,0.08)' : 'rgba(200,92,56,0.08)') : 'var(--bg)',
                                      color: g ? (g.value >= 10 ? '#2E7D32' : '#C85C38') : 'var(--text3)',
                                      fontWeight: g ? 500 : 400,
                                    }}>
                                    {g ? g.value.toFixed(2) : '—'}
                                  </div>
                                )}
                              </td>
                            )
                          })}
                          <td style={{ padding: '10px 16px', textAlign: 'center', fontWeight: 600,
                            color: avg(st.id) ? (parseFloat(avg(st.id)!) >= 10 ? '#2E7D32' : '#C85C38') : 'var(--text3)' }}>
                            {avg(st.id) ?? '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="p-3 text-xs" style={{ color: 'var(--text3)', borderTop: '0.5px solid var(--border)' }}>
                  Cliquez sur une cellule pour modifier la note. Appuyez sur Entrée pour valider.
                </div>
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
