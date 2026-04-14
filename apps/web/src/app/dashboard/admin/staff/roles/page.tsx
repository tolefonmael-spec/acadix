'use client'
import AuthGuard from '@/components/layout/AuthGuard'
import Sidebar from '@/components/layout/Sidebar'
import Header from '@/components/layout/Header'
export default function RolesPage() {
  return (
    <AuthGuard allowedRoles={['SCHOOL_DIRECTOR', 'SCHOOL_ADMIN', 'SUPER_ADMIN']}>
      <div className="flex min-h-screen" style={{ background: 'var(--bg)' }}>
        <div className="flex-1 ml-64"><Header title="Gestion des rôles" /><main className="p-7"><div className="card p-8 text-center"><p style={{ color: 'var(--text2)' }}>Page rôles — en développement</p></div></main></div>
      </div>
    </AuthGuard>
  )
}
