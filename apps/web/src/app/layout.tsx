// src/app/layout.tsx
import type { Metadata } from 'next'
import './globals.css'
import { Toaster } from 'react-hot-toast'
import ThemeInit from '@/components/layout/ThemeInit'

export const metadata: Metadata = {
  title: 'Acadix — Plateforme académique',
  description: 'Digitalisation académique au Bénin',
  icons: { icon: '/logo.png' },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Sora:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
      </head>
      <body>
        <ThemeInit />
        {children}
        <Toaster position="top-right" toastOptions={{
          style: { fontFamily: 'Sora, sans-serif', fontSize: '13px', background: 'var(--bg2)', color: 'var(--text)', border: '1px solid var(--border)' },
        }} />
      </body>
    </html>
  )
}
