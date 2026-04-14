'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import Image from 'next/image'
import axios from 'axios'
import { useAuthStore } from '@/store/auth.store'
import ThemeToggle from '@/components/layout/ThemeToggle'

const schema = z.object({
  school_name:      z.string().min(3, 'Nom trop court'),
  school_subdomain: z.string().min(3).regex(/^[a-z0-9-]+$/, 'Minuscules, chiffres et tirets uniquement'),
  school_city:      z.string().optional(),
  school_phone:     z.string().optional(),
  school_email:     z.string().email('Email établissement invalide').optional().or(z.literal('')),
  first_name:       z.string().min(2, 'Prénom requis'),
  last_name:        z.string().min(2, 'Nom requis'),
  email:            z.string().email('Email invalide'),
  password:         z.string().min(8).regex(/[A-Z]/, 'Majuscule requise').regex(/[0-9]/, 'Chiffre requis'),
  confirm_password: z.string(),
  phone:            z.string().optional(),
}).refine(d => d.password === d.confirm_password, {
  message: 'Les mots de passe ne correspondent pas',
  path: ['confirm_password'],
})

type Form = z.infer<typeof schema>
const STEPS = ['Établissement', 'Directeur', 'Sécurité']

export default function RegisterPage() {
  const router = useRouter()
  const { setAuth } = useAuthStore()
  const [step, setStep] = useState(0)
  const [loading, setLoading] = useState(false)

  const { register, handleSubmit, watch, trigger, formState: { errors } } = useForm<Form>({
    resolver: zodResolver(schema),
  })

  const nextStep = async () => {
    const fields: any = [
      ['school_name', 'school_subdomain'],
      ['first_name', 'last_name', 'email', 'phone'],
      ['password', 'confirm_password'],
    ]
    if (await trigger(fields[step])) setStep(s => s + 1)
  }

  const onSubmit = async (data: Form) => {
    setLoading(true)
    try {
      const res = await axios.post('/api/auth/register', {
        school_name:      data.school_name,
        school_subdomain: data.school_subdomain,
        school_city:      data.school_city,
        school_phone:     data.school_phone,
        school_email:     data.school_email || undefined,
        first_name:       data.first_name,
        last_name:        data.last_name,
        email:            data.email,
        password:         data.password,
        phone:            data.phone,
      })
      const { user, tokens } = res.data.data
      setAuth(user, tokens.access_token)
      toast.success('Établissement créé ! Bienvenue sur Acadix 🎉')
      router.push('/dashboard/admin')
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message ?? 'Erreur lors de la création')
    } finally {
      setLoading(false)
    }
  }

  const subdomain = watch('school_subdomain') ?? ''

  const inputStyle = { background: 'var(--bg2)', color: 'var(--text)', borderColor: 'var(--border)' }
  const labelStyle = { color: 'var(--text2)' }

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--bg)' }}>
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b"
        style={{ borderColor: 'var(--border)', background: 'var(--bg2)' }}>
        <div className="flex items-center gap-3">
          <Image src="/logo.png" alt="Acadix" width={36} height={36} className="rounded-xl object-contain" />
          <span className="font-bold text-lg" style={{ color: 'var(--text)' }}>Acadix</span>
        </div>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <a href="/login" className="text-sm font-medium hover:underline" style={{ color: 'var(--brand)' }}>
            Déjà un compte ?
          </a>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-lg">
          <div className="text-center mb-8">
            <h1 className="text-2xl font-bold mb-2" style={{ color: 'var(--text)' }}>
              Créer votre établissement
            </h1>
            <p className="text-sm" style={{ color: 'var(--text2)' }}>
              Inscription gratuite · Essai 30 jours inclus
            </p>
          </div>

          {/* Stepper */}
          <div className="flex gap-2 mb-8">
            {STEPS.map((s, i) => (
              <div key={s} className="flex-1">
                <div className="h-1.5 rounded-full transition-all"
                  style={{ background: i <= step ? 'var(--brand)' : 'var(--border)' }} />
                <div className="text-xs mt-1.5 font-medium"
                  style={{ color: i === step ? 'var(--brand)' : i < step ? 'var(--text3)' : 'var(--text3)' }}>
                  {s}
                </div>
              </div>
            ))}
          </div>

          <div className="card p-6">
            <form onSubmit={handleSubmit(onSubmit)}>

              {step === 0 && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wide mb-1.5" style={labelStyle}>
                      Nom de l'établissement *
                    </label>
                    <input {...register('school_name')} placeholder="Ex: Lycée National A. Migan"
                      className="input-field" style={inputStyle} />
                    {errors.school_name && <p className="text-red-500 text-xs mt-1">{errors.school_name.message}</p>}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wide mb-1.5" style={labelStyle}>
                      Sous-domaine *
                    </label>
                    <div className="flex items-center border rounded-lg overflow-hidden focus-within:border-orange-500"
                      style={{ borderColor: 'var(--border)' }}>
                      <input {...register('school_subdomain')} placeholder="lycee-migan"
                        className="flex-1 px-3 py-2 text-sm outline-none" style={{ ...inputStyle, border: 'none' }} />
                      <span className="px-3 py-2 text-sm border-l text-xs"
                        style={{ borderColor: 'var(--border)', color: 'var(--text3)', background: 'var(--bg3)' }}>
                        .acadix.bj
                      </span>
                    </div>
                    {subdomain && <p className="text-xs mt-1" style={{ color: 'var(--secondary)' }}>→ {subdomain}.acadix.bj</p>}
                    {errors.school_subdomain && <p className="text-red-500 text-xs mt-1">{errors.school_subdomain.message}</p>}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wide mb-1.5" style={labelStyle}>Ville</label>
                      <input {...register('school_city')} placeholder="Cotonou" className="input-field" style={inputStyle} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wide mb-1.5" style={labelStyle}>Téléphone</label>
                      <input {...register('school_phone')} placeholder="+229 XX XX" className="input-field" style={inputStyle} />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wide mb-1.5" style={labelStyle}>Email de l'établissement</label>
                    <input {...register('school_email')} type="email" placeholder="contact@lycee.bj" className="input-field" style={inputStyle} />
                  </div>
                </div>
              )}

              {step === 1 && (
                <div className="space-y-4">
                  <div className="p-3 rounded-lg text-xs" style={{ background: 'var(--secondary-lt)', color: 'var(--secondary)' }}>
                    Ces informations correspondent au directeur de l'établissement, qui aura le contrôle total de la plateforme.
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wide mb-1.5" style={labelStyle}>Prénom *</label>
                      <input {...register('first_name')} placeholder="Jean" className="input-field" style={inputStyle} />
                      {errors.first_name && <p className="text-red-500 text-xs mt-1">{errors.first_name.message}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wide mb-1.5" style={labelStyle}>Nom *</label>
                      <input {...register('last_name')} placeholder="Kola" className="input-field" style={inputStyle} />
                      {errors.last_name && <p className="text-red-500 text-xs mt-1">{errors.last_name.message}</p>}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wide mb-1.5" style={labelStyle}>Email du directeur *</label>
                    <input {...register('email')} type="email" placeholder="directeur@lycee.bj" className="input-field" style={inputStyle} />
                    {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wide mb-1.5" style={labelStyle}>Téléphone du directeur</label>
                    <input {...register('phone')} placeholder="+229 XX XX XX XX" className="input-field" style={inputStyle} />
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wide mb-1.5" style={labelStyle}>
                      Mot de passe *
                    </label>
                    <input {...register('password')} type="password"
                      placeholder="Min. 8 caractères, 1 majuscule, 1 chiffre" className="input-field" style={inputStyle} />
                    {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wide mb-1.5" style={labelStyle}>
                      Confirmer le mot de passe *
                    </label>
                    <input {...register('confirm_password')} type="password"
                      placeholder="Répétez" className="input-field" style={inputStyle} />
                    {errors.confirm_password && <p className="text-red-500 text-xs mt-1">{errors.confirm_password.message}</p>}
                  </div>
                  <div className="p-3 rounded-lg text-xs" style={{ background: 'var(--bg3)', color: 'var(--text2)' }}>
                    En créant un compte, vous acceptez les conditions d'utilisation d'Acadix. Essai gratuit de 30 jours, sans carte bancaire.
                  </div>
                </div>
              )}

              <div className="flex gap-3 mt-6">
                {step > 0 && (
                  <button type="button" onClick={() => setStep(s => s - 1)} className="btn-outline flex-1 py-2.5">
                    ← Retour
                  </button>
                )}
                {step < 2 ? (
                  <button type="button" onClick={nextStep} className="btn-primary flex-1 py-2.5">
                    Continuer →
                  </button>
                ) : (
                  <button type="submit" disabled={loading} className="btn-primary flex-1 py-2.5">
                    {loading ? (
                      <svg className="animate-spin w-4 h-4 mx-auto" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                      </svg>
                    ) : '🎉 Créer mon établissement'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
