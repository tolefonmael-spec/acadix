'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import { useAuthStore } from '@/store/auth.store'
import ThemeToggle from '@/components/layout/ThemeToggle'
import axios from 'axios'

const schema = z.object({
  email:    z.string().email('Email invalide'),
  password: z.string().min(1, 'Mot de passe requis'),
})
type Form = z.infer<typeof schema>

export default function LoginPage() {
  const router = useRouter()
  const { setAuth } = useAuthStore()
  const [loading, setLoading] = useState(false)
  const [showPwd, setShowPwd] = useState(false)

  const { register, handleSubmit, formState: { errors } } = useForm<Form>({
    resolver: zodResolver(schema),
  })

  const onSubmit = async (data: Form) => {
    setLoading(true)
    try {
      const res = await axios.post('/api/auth/login', data)
      const { user, tokens } = res.data.data
      setAuth(user, tokens.access_token)
      toast.success(`Bienvenue, ${user.first_name} !`)
      const role = user.role
      if (['SCHOOL_DIRECTOR', 'SCHOOL_ADMIN', 'SUPER_ADMIN'].includes(role)) router.push('/dashboard/admin')
      else if (role === 'TEACHER') router.push('/dashboard/teacher')
      else router.push('/dashboard/student')
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message ?? 'Email ou mot de passe incorrect')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex" style={{ background: 'var(--bg)' }}>

      {/* Panneau gauche décoratif */}
      <div className="hidden lg:flex w-[48%] flex-col justify-between p-12 relative overflow-hidden"
        style={{ background: 'var(--sidebar-bg)' }}>
        <div className="absolute top-0 right-0 w-80 h-80 rounded-full opacity-10 pointer-events-none"
          style={{ background: 'var(--brand)', transform: 'translate(40%, -40%)' }} />

        {/* Logo */}
        <div className="flex items-center gap-4 z-10">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'var(--brand)' }}>
            <svg width="26" height="26" viewBox="0 0 26 26" fill="none">
              <path d="M13 2L3 22h5.5l2-4.5h5l2 4.5H23L13 2z" fill="white" opacity="0.95"/>
              <path d="M10 15.5L13 9l3 6.5H10z" fill="white" opacity="0.45"/>
            </svg>
          </div>
          <div>
            <div className="text-white font-bold text-2xl tracking-tight">Acadix</div>
            <div className="text-xs" style={{ color: 'rgba(255,255,255,0.4)' }}>Plateforme académique digitale</div>
          </div>
        </div>

        <div className="z-10">
          <h1 className="text-4xl font-bold text-white leading-tight mb-4">
            Digitalisation<br />académique<br />
            <span style={{ color: '#F5A623' }}>au Bénin 🇧🇯</span>
          </h1>
          <p className="text-sm leading-relaxed max-w-xs" style={{ color: 'rgba(255,255,255,0.5)' }}>
            Gérez vos examens, devoirs, notes et bulletins depuis une seule plateforme sécurisée.
          </p>
          <div className="grid grid-cols-2 gap-3 mt-8">
            {[['50+','Établissements'],['12K+','Étudiants'],['98%','Satisfaction'],['99.9%','Disponibilité']].map(([v,l])=>(
              <div key={l} className="rounded-xl p-4"
                style={{ background: 'rgba(255,255,255,0.07)', border: '0.5px solid rgba(255,255,255,0.1)' }}>
                <div className="text-2xl font-bold text-white">{v}</div>
                <div className="text-xs mt-1" style={{ color: 'rgba(255,255,255,0.4)' }}>{l}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="text-xs z-10" style={{ color: 'rgba(255,255,255,0.2)' }}>© 2025 Acadix</div>
      </div>

      {/* Panneau droit */}
      <div className="flex-1 flex flex-col">
        <div className="flex justify-between items-center p-4 lg:justify-end">
          {/* Logo mobile */}
          <div className="flex items-center gap-2 lg:hidden">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: 'var(--brand)' }}>
              <svg width="18" height="18" viewBox="0 0 26 26" fill="none">
                <path d="M13 2L3 22h5.5l2-4.5h5l2 4.5H23L13 2z" fill="white"/>
              </svg>
            </div>
            <span className="font-bold" style={{ color: 'var(--text)' }}>Acadix</span>
          </div>
          <ThemeToggle />
        </div>

        <div className="flex-1 flex items-center justify-center p-8">
          <div className="w-full max-w-md">
            <div className="mb-8">
              <h2 className="text-2xl font-bold mb-1" style={{ color: 'var(--text)' }}>Connexion</h2>
              <p className="text-sm" style={{ color: 'var(--text2)' }}>
                Connectez-vous à votre espace.{' '}
                <a href="/register" className="font-medium hover:underline" style={{ color: 'var(--brand)' }}>
                  Créer un établissement
                </a>
              </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide mb-1.5"
                  style={{ color: 'var(--text2)' }}>Adresse email</label>
                <input {...register('email')} type="email" placeholder="votre@email.com"
                  className="input-field" autoComplete="email" />
                {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wide"
                    style={{ color: 'var(--text2)' }}>Mot de passe</label>
                </div>
                <div className="relative">
                  <input {...register('password')} type={showPwd ? 'text' : 'password'}
                    placeholder="••••••••" className="input-field pr-10" autoComplete="current-password" />
                  <button type="button" onClick={() => setShowPwd(!showPwd)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-sm"
                    style={{ color: 'var(--text3)' }}>
                    {showPwd ? '🙈' : '👁'}
                  </button>
                </div>
                {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>}
              </div>

              <button type="submit" disabled={loading} className="btn-primary w-full py-3">
                {loading
                  ? <svg className="animate-spin w-4 h-4 mx-auto" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
                  : 'Se connecter →'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
