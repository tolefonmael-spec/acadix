'use client'
import { useEffect, useState } from 'react'
import AuthGuard from '@/components/layout/AuthGuard'
import Sidebar from '@/components/layout/Sidebar'
import Header from '@/components/layout/Header'
import { useAuthStore } from '@/store/auth.store'
import api from '@/lib/api'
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

export default function SettingsPage() {
  const { user, setUser } = useAuthStore()
  const [form, setForm] = useState({ name: '', address: '', city: '', phone: '', email: '', website: '' })
  const [saving, setSaving]   = useState(false)
  const [pwForm, setPwForm]   = useState({ current_password: '', new_password: '', confirm: '' })
  const [savingPw, setSavingPw] = useState(false)
  const [loaded, setLoaded]   = useState(false)

  useEffect(() => {
    if (!user?.school?.id) return
    api.get(`/schools/${user.school.id}`).then(res => {
      const s = res.data?.data
      if (s) {
        setForm({
          name: s.name ?? '', address: s.address ?? '', city: s.city ?? '',
          phone: s.phone ?? '', email: s.email ?? '', website: s.website ?? '',
        })
        setLoaded(true)
      }
    }).catch(() => toast.error('Impossible de charger les paramètres'))
  }, [user?.school?.id])

  async function handleSaveSchool(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim()) { toast.error('Le nom de l\'établissement est requis'); return }
    setSaving(true)
    try {
      await api.patch(`/schools/${user!.school!.id}`, form)
      toast.success('Paramètres enregistrés')
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message ?? 'Erreur lors de l\'enregistrement')
    } finally { setSaving(false) }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault()
    if (pwForm.new_password !== pwForm.confirm) { toast.error('Les mots de passe ne correspondent pas'); return }
    if (pwForm.new_password.length < 8) { toast.error('Minimum 8 caractères'); return }
    setSavingPw(true)
    try {
      await api.post('/auth/change-password', {
        current_password: pwForm.current_password,
        new_password: pwForm.new_password,
      })
      toast.success('Mot de passe modifié')
      setPwForm({ current_password: '', new_password: '', confirm: '' })
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message ?? 'Erreur lors du changement de mot de passe')
    } finally { setSavingPw(false) }
  }

  const F = ({ label, field, type = 'text', placeholder = '' }: { label: string; field: keyof typeof form; type?: string; placeholder?: string }) => (
    <div>
      <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text2)' }}>{label}</label>
      <input type={type} className="input w-full" placeholder={placeholder}
        value={form[field]} onChange={e => setForm(f => ({ ...f, [field]: e.target.value }))} />
    </div>
  )

  return (
    <AuthGuard allowedRoles={['SCHOOL_DIRECTOR', 'SCHOOL_ADMIN', 'SUPER_ADMIN']}>
      <div className="flex min-h-screen" style={{ background: 'var(--bg)' }}>
        <Sidebar items={NAV} />
        <div className="flex-1 ml-64 flex flex-col min-h-screen">
          <Header title="Paramètres" subtitle={user?.school?.name} />
          <main className="flex-1 p-7 max-w-2xl">

            {/* Infos établissement */}
            <div className="card p-6 mb-6">
              <h2 className="font-semibold text-sm mb-5" style={{ color: 'var(--text)' }}>Informations de l'établissement</h2>
              {!loaded ? (
                <div className="flex justify-center py-8">
                  <div className="w-6 h-6 border-2 border-t-transparent rounded-full animate-spin"
                    style={{ borderColor: 'var(--brand)', borderTopColor: 'transparent' }} />
                </div>
              ) : (
                <form onSubmit={handleSaveSchool} className="space-y-4">
                  <F label="Nom de l'établissement *" field="name" placeholder="Ex: Lycée National de Cotonou" />
                  <div className="grid grid-cols-2 gap-4">
                    <F label="Ville" field="city" placeholder="Ex: Cotonou" />
                    <F label="Téléphone" field="phone" placeholder="Ex: +229 97 00 00 00" />
                  </div>
                  <F label="Adresse" field="address" placeholder="Ex: Avenue de la Marina, Cotonou" />
                  <div className="grid grid-cols-2 gap-4">
                    <F label="Email de contact" field="email" type="email" placeholder="contact@ecole.bj" />
                    <F label="Site web" field="website" placeholder="https://ecole.bj" />
                  </div>

                  {/* Sous-domaine (lecture seule) */}
                  <div>
                    <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text2)' }}>Sous-domaine Acadix</label>
                    <div className="input w-full flex items-center gap-1" style={{ background: 'var(--bg)', cursor: 'not-allowed' }}>
                      <span style={{ color: 'var(--text3)' }}>{user?.school?.subdomain}</span>
                      <span style={{ color: 'var(--text3)' }}>.acadix.bj</span>
                    </div>
                    <p className="text-xs mt-1" style={{ color: 'var(--text3)' }}>Le sous-domaine ne peut pas être modifié après la création.</p>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button type="submit" disabled={saving} className="btn-primary px-5 py-2 text-sm">
                      {saving ? 'Enregistrement...' : 'Enregistrer les modifications'}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Sécurité — changement de mot de passe */}
            <div className="card p-6 mb-6">
              <h2 className="font-semibold text-sm mb-5" style={{ color: 'var(--text)' }}>Sécurité du compte</h2>
              <form onSubmit={handleChangePassword} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text2)' }}>Mot de passe actuel</label>
                  <input type="password" className="input w-full" required
                    value={pwForm.current_password} onChange={e => setPwForm(f => ({ ...f, current_password: e.target.value }))} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text2)' }}>Nouveau mot de passe</label>
                    <input type="password" className="input w-full" minLength={8} required
                      value={pwForm.new_password} onChange={e => setPwForm(f => ({ ...f, new_password: e.target.value }))} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text2)' }}>Confirmer</label>
                    <input type="password" className="input w-full" required
                      value={pwForm.confirm} onChange={e => setPwForm(f => ({ ...f, confirm: e.target.value }))} />
                  </div>
                </div>
                <div className="text-xs p-3 rounded-lg" style={{ background: 'rgba(27,79,107,0.06)', color: 'var(--text2)' }}>
                  Minimum 8 caractères, au moins 1 majuscule et 1 chiffre.
                </div>
                <div className="flex justify-end">
                  <button type="submit" disabled={savingPw}
                    className="px-5 py-2 text-sm rounded-lg border font-medium"
                    style={{ borderColor: 'var(--border)', color: 'var(--text)', background: 'var(--card)' }}>
                    {savingPw ? 'Modification...' : 'Changer le mot de passe'}
                  </button>
                </div>
              </form>
            </div>

            {/* Infos compte */}
            <div className="card p-6">
              <h2 className="font-semibold text-sm mb-4" style={{ color: 'var(--text)' }}>Votre compte</h2>
              <div className="space-y-3">
                {[
                  { label: 'Nom complet', value: `${user?.first_name ?? ''} ${user?.last_name ?? ''}` },
                  { label: 'Email', value: user?.email ?? '—' },
                  { label: 'Rôle', value: user?.role === 'SCHOOL_DIRECTOR' ? 'Directeur' : user?.role === 'SUPER_ADMIN' ? 'Super Admin' : 'Administrateur' },
                  { label: 'Sous-domaine', value: `${user?.school?.subdomain ?? '—'}.acadix.bj` },
                ].map(row => (
                  <div key={row.label} className="flex justify-between items-center py-2"
                    style={{ borderBottom: '0.5px solid var(--border)' }}>
                    <span className="text-xs font-medium" style={{ color: 'var(--text2)' }}>{row.label}</span>
                    <span className="text-sm" style={{ color: 'var(--text)' }}>{row.value}</span>
                  </div>
                ))}
              </div>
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
