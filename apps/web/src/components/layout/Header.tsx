'use client'
import { useAuthStore } from '@/store/auth.store'
import ThemeToggle from './ThemeToggle'

interface HeaderProps {
  title: string
  subtitle?: string
  actions?: React.ReactNode
}

export default function Header({ title, subtitle, actions }: HeaderProps) {
  return (
    <header className="h-[60px] flex items-center px-7 gap-4 sticky top-0 z-40 border-b"
      style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}>
      <div className="flex-1 min-w-0">
        <div className="text-base font-semibold truncate" style={{ color: 'var(--text)' }}>{title}</div>
        {subtitle && <div className="text-xs truncate" style={{ color: 'var(--text2)' }}>{subtitle}</div>}
      </div>
      <div className="flex items-center gap-3">
        {actions}
        <ThemeToggle />
      </div>
    </header>
  )
}
