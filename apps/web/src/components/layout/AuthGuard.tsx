'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore, UserRole } from '@/store/auth.store'

interface Props {
  children: React.ReactNode
  allowedRoles?: UserRole[]
}

// Rôles admin — redirigent vers /dashboard/admin
const ADMIN_ROLES: UserRole[] = ['SUPER_ADMIN', 'SCHOOL_DIRECTOR', 'SCHOOL_ADMIN']

export default function AuthGuard({ children, allowedRoles }: Props) {
  const router = useRouter()
  const { isAuthenticated, user } = useAuthStore()
  const [mounted, setMounted] = useState(false)

  useEffect(() => { setMounted(true) }, [])

  useEffect(() => {
    if (!mounted) return
    if (!isAuthenticated || !user) {
      router.replace('/login')
      return
    }
    if (allowedRoles && !allowedRoles.includes(user.role)) {
      if (ADMIN_ROLES.includes(user.role)) router.replace('/dashboard/admin')
      else if (user.role === 'TEACHER') router.replace('/dashboard/teacher')
      else router.replace('/dashboard/student')
    }
  }, [mounted, isAuthenticated, user, router, allowedRoles])

  // Évite le flash SSR
  if (!mounted) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg)' }}>
      <div className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin"
        style={{ borderColor: 'var(--brand)', borderTopColor: 'transparent' }} />
    </div>
  )

  if (!isAuthenticated || !user) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg)' }}>
      <div className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin"
        style={{ borderColor: 'var(--brand)', borderTopColor: 'transparent' }} />
    </div>
  )

  if (allowedRoles && !allowedRoles.includes(user.role)) return null

  return <>{children}</>
}
