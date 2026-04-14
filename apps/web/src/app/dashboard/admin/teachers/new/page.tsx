'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import axios from 'axios'
import AuthGuard from '@/components/layout/AuthGuard'
import Header from '@/components/layout/Header'
import { useAuthStore } from '@/store/auth.store'

export default function NewUserPage() {
  const router = useRouter()
  const { token } = useAuthStore()
  const [loading, setLoading] = useState(false)
  const isTeacher = typeof window !== 'undefined' && window.location.pathname.includes('teacher')
  const { register, handleSubmit } = useForm()

  const onSubmit = async (data: any) => {
    setLoading(true)
    try {
      const endpoint = isTeacher ? '/api/users/teachers' : '/api/users/students'
      await axios.post(endpoint, data, { headers: { Authorization: `Bearer ${token}` } })
      toast.success('Compte créé et email envoyé !')
      router.back()
    } catch (e: any) {
      toast.error(e.response?.data?.error?.message ?? 'Erreur')
    } finally { setLoading(false) }
  }

  return (
    <AuthGuard allowedRoles={['SCHOOL_DIRECTOR', 'SCHOOL_ADMIN', 'SUPER_ADMIN']}>
      <div className="flex min-h-screen" style={{ background: 'var(--bg)' }}>
        <div className="ml-64 flex-1">
          <Header title={isTeacher ? 'Nouveau professeur' : 'Nouvel élève'} />
          <main className="p-7 max-w-lg">
            <div className="card p-6">
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: 'var(--text2)' }}>Prénom *</label>
                    <input {...register('first_name', { required: true })} className="input-field" placeholder="Prénom" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: 'var(--text2)' }}>Nom *</label>
                    <input {...register('last_name', { required: true })} className="input-field" placeholder="Nom" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: 'var(--text2)' }}>Email *</label>
                  <input {...register('email', { required: true })} type="email" className="input-field" placeholder="email@exemple.com" />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: 'var(--text2)' }}>Téléphone</label>
                  <input {...register('phone')} className="input-field" placeholder="+229 XX XX XX XX" />
                </div>
                <div className="flex gap-3 pt-2">
                  <button type="button" onClick={() => router.back()} className="btn-outline flex-1 py-2.5">Annuler</button>
                  <button type="submit" disabled={loading} className="btn-primary flex-1 py-2.5">
                    {loading ? 'Création...' : 'Créer et envoyer email'}
                  </button>
                </div>
              </form>
            </div>
          </main>
        </div>
      </div>
    </AuthGuard>
  )
}
