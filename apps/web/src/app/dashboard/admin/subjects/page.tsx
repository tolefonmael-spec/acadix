'use client'
import AuthGuard from '@/components/layout/AuthGuard'
import Header from '@/components/layout/Header'
export default function Page() {
  return (
    <AuthGuard allowedRoles={['SCHOOL_DIRECTOR', 'SCHOOL_ADMIN', 'SUPER_ADMIN']}>
      <div className="flex min-h-screen" style={{ background: 'var(--bg)' }}>
        <div className="ml-64 flex-1"><Header title="Matières" /><main className="p-7"><div className="card p-8 text-center"><p style={{ color: 'var(--text2)' }}>Section en développement 🚧</p></div></main></div>
      </div>
    </AuthGuard>
  )
}
