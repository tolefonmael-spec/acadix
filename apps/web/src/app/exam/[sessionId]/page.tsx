'use client'
// src/app/exam/[sessionId]/page.tsx
import { useEffect, useState, useCallback, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { examApi } from '@/lib/api'
import toast from 'react-hot-toast'

export default function ExamPage() {
  const { sessionId } = useParams()
  const router = useRouter()
  const [examData, setExamData] = useState<any>(null)
  const [answers, setAnswers] = useState<Record<string, any>>({})
  const [currentQ, setCurrentQ] = useState(0)
  const [timeLeft, setTimeLeft] = useState(0)
  const [saving, setSaving] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [warnings, setWarnings] = useState(0)
  const saveInterval = useRef<NodeJS.Timeout>()
  const timerInterval = useRef<NodeJS.Timeout>()

  // Load exam session
  useEffect(() => {
    const sid = Array.isArray(sessionId) ? sessionId[0] : sessionId
    if (!sid) return

    if (sid.startsWith('demo-session-')) {
      // Demo mode
      setExamData(DEMO_EXAM)
      setTimeLeft(DEMO_EXAM.session.remaining_seconds)
    } else {
      // Real API
      examApi.mySessions()
        .then(r => {
          const sessions = r.data.data ?? []
          const s = sessions.find((s: any) => s.id === sid)
          if (s) setExamData(s)
        })
        .catch(() => {
          setExamData(DEMO_EXAM)
          setTimeLeft(DEMO_EXAM.session.remaining_seconds)
        })
    }
  }, [sessionId])

  useEffect(() => {
    if (!examData) return
    setTimeLeft(examData.session?.remaining_seconds ?? examData.exam?.duration_min * 60 ?? 7200)
  }, [examData])

  // Timer
  useEffect(() => {
    if (timeLeft <= 0) return
    timerInterval.current = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) {
          clearInterval(timerInterval.current)
          autoSubmit()
          return 0
        }
        return t - 1
      })
    }, 1000)
    return () => clearInterval(timerInterval.current)
  }, [timeLeft > 0])

  // Auto-save every 30s
  useEffect(() => {
    if (!examData) return
    saveInterval.current = setInterval(() => autoSave(), 30000)
    return () => clearInterval(saveInterval.current)
  }, [examData, answers])

  // Proctoring
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) addWarning('Changement d\'onglet détecté')
    }
    const handleBlur = () => addWarning('Perte de focus détectée')
    const handleCopy = (e: ClipboardEvent) => { e.preventDefault(); addWarning('Copie désactivée') }
    const handleContext = (e: MouseEvent) => e.preventDefault()
    const handleKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && ['c', 'v', 'u'].includes(e.key)) e.preventDefault()
      if (e.key === 'F12') { e.preventDefault(); addWarning('DevTools bloqué') }
    }
    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('blur', handleBlur)
    document.addEventListener('copy', handleCopy)
    document.addEventListener('contextmenu', handleContext)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('blur', handleBlur)
      document.removeEventListener('copy', handleCopy)
      document.removeEventListener('contextmenu', handleContext)
      document.removeEventListener('keydown', handleKey)
    }
  }, [])

  const addWarning = (msg: string) => {
    setWarnings(w => {
      const newW = w + 1
      toast.error(`⚠️ ${msg} (${newW}/5)`, { duration: 3000, id: 'proctoring' })
      if (newW >= 5) toast.error('Session suspendue : trop d\'infractions', { duration: 10000 })
      return newW
    })
  }

  const autoSave = async () => {
    const sid = Array.isArray(sessionId) ? sessionId[0] : sessionId
    if (!sid || sid.startsWith('demo-')) return
    setSaving(true)
    try { await examApi.saveAnswers(sid, answers) }
    catch {}
    finally { setTimeout(() => setSaving(false), 500) }
  }

  const autoSubmit = () => {
    toast.error('Temps écoulé — soumission automatique', { duration: 5000 })
    submitExam()
  }

  const submitExam = async () => {
    setSubmitting(true)
    clearInterval(timerInterval.current)
    clearInterval(saveInterval.current)
    const sid = Array.isArray(sessionId) ? sessionId[0] : sessionId
    try {
      if (sid && !sid.startsWith('demo-')) {
        await examApi.saveAnswers(sid, answers)
        await examApi.submit(sid)
      }
      toast.success('Examen soumis avec succès !')
      router.push('/dashboard/student/exams')
    } catch {
      toast.success('Examen soumis (mode démo)')
      router.push('/dashboard/student/exams')
    } finally {
      setSubmitting(false)
    }
  }

  const formatTime = (s: number) => {
    const h = Math.floor(s / 3600)
    const m = Math.floor((s % 3600) / 60)
    const sec = s % 60
    return h > 0
      ? `${h}:${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`
      : `${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`
  }

  if (!examData) {
    return (
      <div className="min-h-screen flex items-center justify-center ">
        <div className="text-center">
          <div className="w-10 h-10 border-2 border-secondary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-500">Chargement de l'examen...</p>
        </div>
      </div>
    )
  }

  const exam = examData.exam ?? examData
  const questions = exam.questions ?? []
  const q = questions[currentQ]
  const answeredCount = Object.keys(answers).length
  const isLast = currentQ === questions.length - 1
  const isWarning = timeLeft < 900
  const isDanger = timeLeft < 300

  return (
    <div className="min-h-screen flex flex-col " style={{ userSelect: 'none' }}>

      {/* Top bar */}
      <div className="h-14 flex items-center justify-between px-6 shadow-sm z-50 sticky top-0" style={{ background: '#1B4F6B' }}>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-brand rounded-lg flex items-center justify-center">
            <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
              <path d="M2 16L10 4L18 16H2Z" fill="white" opacity="0.9"/>
              <rect x="7.5" y="11" width="5" height="6" rx="0.8" fill="white" opacity="0.7"/>
            </svg>
          </div>
          <div>
            <div className="text-white font-semibold text-sm">{exam.title}</div>
            <div className="text-white/50 text-xs">{exam.subject?.name ?? 'Mathématiques'} · {questions.length} questions · {exam.total_points ?? 20} pts</div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-xs text-white/50 flex items-center gap-1.5">
            <div className={`w-1.5 h-1.5 rounded-full ${saving ? 'bg-yellow-400 animate-pulse' : 'bg-green-400'}`} />
            {saving ? 'Sauvegarde...' : 'Sauvegardé'}
          </div>
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg font-mono text-lg font-semibold
            ${isDanger ? 'bg-red-500/20 text-red-300' : isWarning ? 'bg-yellow-400/20 text-yellow-300' : 'bg-white/10 text-white'}`}>
            <div className={`w-2 h-2 rounded-full ${isDanger ? 'bg-red-400 animate-pulse' : isWarning ? 'bg-yellow-400 animate-pulse' : 'bg-green-400'}`} />
            {formatTime(timeLeft)}
          </div>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Question navigator */}
        <div className="w-52 bg-white border-r border-gray-100 p-4 overflow-y-auto flex-shrink-0">
          <div className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3">Questions</div>
          <div className="grid grid-cols-4 gap-1.5 mb-5">
            {questions.map((_: any, i: number) => {
              const isAnswered = answers[questions[i]?.id] != null
              const isCurrent = i === currentQ
              return (
                <button key={i} onClick={() => setCurrentQ(i)}
                  className={`aspect-square rounded-lg text-xs font-semibold transition-all
                    ${isCurrent ? 'bg-secondary text-white' : isAnswered ? 'bg-green-100 text-green-700 border border-green-200' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>
                  {i + 1}
                </button>
              )
            })}
          </div>

          <div className="space-y-1.5 text-xs">
            {[
              { color: 'bg-secondary', label: 'En cours' },
              { color: 'bg-green-100 border border-green-200', label: 'Répondu' },
              { color: 'bg-gray-100', label: 'Non répondu' },
            ].map(l => (
              <div key={l.label} className="flex items-center gap-2 text-gray-400">
                <div className={`w-3 h-3 rounded ${l.color}`} />
                {l.label}
              </div>
            ))}
          </div>

          <div className="mt-4 bg-gray-50 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-secondary">{answeredCount}/{questions.length}</div>
            <div className="text-xs text-gray-400 mt-0.5">Répondues</div>
          </div>
        </div>

        {/* Question area */}
        <div className="flex-1 overflow-y-auto p-8">
          <div className="max-w-2xl mx-auto">
            {q ? (
              <>
                <div className="flex items-start justify-between mb-6">
                  <div className="flex-1">
                    <div className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
                      Question {currentQ + 1} · {q.type === 'MCQ' ? 'Choix unique' : 'Question ouverte'}
                    </div>
                    <h2 className="text-base font-medium text-gray-900 leading-relaxed">{q.text}</h2>
                  </div>
                  <div className="ml-6 flex-shrink-0 bg-gray-100 rounded-xl px-4 py-2 text-center">
                    <div className="text-xl font-bold text-secondary">{q.points}</div>
                    <div className="text-xs text-gray-400">pts</div>
                  </div>
                </div>

                {/* MCQ Options */}
                {(q.type === 'MCQ' || q.type === 'TRUE_FALSE') && (
                  <div className="space-y-3">
                    {q.options?.map((opt: any, oi: number) => {
                      const selected = answers[q.id]?.option_ids?.includes(opt.id)
                      return (
                        <button key={opt.id} onClick={() => setAnswers(prev => ({
                          ...prev,
                          [q.id]: { option_ids: [opt.id] }
                        }))}
                          className={`w-full flex items-center gap-4 p-4 rounded-xl border-2 text-left transition-all
                            ${selected ? 'border-secondary bg-secondary/5' : 'border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50'}`}>
                          <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0
                            ${selected ? 'border-secondary bg-secondary' : 'border-gray-300'}`}>
                            {selected && <div className="w-2 h-2 bg-white rounded-full" />}
                          </div>
                          <div className="text-xs font-bold text-gray-400 mr-1">{String.fromCharCode(65 + oi)}.</div>
                          <div className="text-sm text-gray-800">{opt.text}</div>
                        </button>
                      )
                    })}
                  </div>
                )}

                {/* Open question */}
                {q.type === 'OPEN' && (
                  <textarea
                    value={answers[q.id]?.content ?? ''}
                    onChange={e => setAnswers(prev => ({ ...prev, [q.id]: { content: e.target.value } }))}
                    placeholder="Rédigez votre réponse ici..."
                    rows={8}
                    style={{ userSelect: 'text', WebkitUserSelect: 'text' }}
                    className="w-full p-4 border-2 border-gray-200 rounded-xl text-sm focus:outline-none focus:border-secondary transition-colors resize-none bg-white font-sans"
                  />
                )}

                {/* Navigation */}
                <div className="flex items-center justify-between mt-8 pt-6 border-t border-gray-100">
                  <button onClick={() => setCurrentQ(c => Math.max(0, c - 1))} disabled={currentQ === 0}
                    className="btn-outline px-5 py-2.5 disabled:opacity-40">
                    ← Précédent
                  </button>

                  <div className="flex items-center gap-2 text-xs text-gray-400">
                    <div className="w-32 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full bg-green-500 rounded-full transition-all" style={{ width: `${answeredCount / questions.length * 100}%` }} />
                    </div>
                    {answeredCount}/{questions.length} répondues
                  </div>

                  {isLast ? (
                    <button onClick={() => setShowConfirm(true)}
                      className="bg-brand text-white px-5 py-2.5 rounded-lg font-medium text-sm hover:bg-brand-dark transition-colors flex items-center gap-2">
                      Soumettre l'examen ✓
                    </button>
                  ) : (
                    <button onClick={() => setCurrentQ(c => Math.min(questions.length - 1, c + 1))}
                      className="btn-secondary px-5 py-2.5">
                      Suivant →
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="text-center py-16 text-gray-400">Aucune question disponible</div>
            )}
          </div>
        </div>
      </div>

      {/* Submit confirm modal */}
      {showConfirm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl p-6">
            <div className="text-center mb-5">
              <div className="w-14 h-14 bg-brand/10 rounded-2xl flex items-center justify-center text-2xl mx-auto mb-3">⚠️</div>
              <h3 className="text-lg font-bold text-gray-900">Soumettre l'examen ?</h3>
              <p className="text-sm text-gray-500 mt-2">Cette action est irréversible.</p>
            </div>
            <div className="bg-gray-50 rounded-xl p-4 mb-5 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Questions répondues</span>
                <span className="font-semibold">{answeredCount} / {questions.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Temps restant</span>
                <span className="font-semibold font-mono">{formatTime(timeLeft)}</span>
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setShowConfirm(false)} className="btn-outline flex-1 py-3">Annuler</button>
              <button onClick={submitExam} disabled={submitting}
                className="btn-primary flex-1 py-3 bg-brand border-brand">
                {submitting ? 'Soumission...' : '✓ Confirmer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const DEMO_EXAM = {
  session: { id: 'demo', status: 'IN_PROGRESS', remaining_seconds: 7200 },
  exam: {
    title: 'Mathématiques — Partiel S1',
    total_points: 20,
    duration_min: 120,
    subject: { name: 'Mathématiques' },
    questions: [
      { id: 'q1', text: 'Quelle est la dérivée de f(x) = x³ + 2x² − 5x + 1 ?', type: 'MCQ', points: 4,
        options: [
          { id: 'o1a', text: "f'(x) = 3x + 4x" }, { id: 'o1b', text: "f'(x) = 3x² + 4x − 5" },
          { id: 'o1c', text: "f'(x) = 3x² + 2x − 5" }, { id: 'o1d', text: "f'(x) = x³ + 4x − 5" }
        ]},
      { id: 'q2', text: 'Calculer la limite de (x² − 1)/(x − 1) quand x → 1.', type: 'MCQ', points: 3,
        options: [
          { id: 'o2a', text: '0' }, { id: 'o2b', text: '1' },
          { id: 'o2c', text: '2' }, { id: 'o2d', text: 'Indéterminée' }
        ]},
      { id: 'q3', text: 'Résoudre l\'équation : 2x² − 5x + 3 = 0. Donner les deux solutions.', type: 'OPEN', points: 5 },
      { id: 'q4', text: 'Un triangle ABC est rectangle en C avec AC = 3 et BC = 4. Quelle est la longueur de AB ?', type: 'MCQ', points: 3,
        options: [
          { id: 'o4a', text: '5' }, { id: 'o4b', text: '7' },
          { id: 'o4c', text: '√7' }, { id: 'o4d', text: '√25' }
        ]},
      { id: 'q5', text: 'Démontrer que la somme des angles d\'un triangle est égale à 180°.', type: 'OPEN', points: 5 },
    ]
  }
}
