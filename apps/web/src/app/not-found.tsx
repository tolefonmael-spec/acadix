// src/app/not-found.tsx
import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F6F3]">
      <div className="text-center">
        <div className="text-6xl font-bold text-gray-200 mb-4">404</div>
        <h2 className="text-xl font-semibold text-gray-700 mb-2">Page introuvable</h2>
        <p className="text-gray-400 mb-6">Cette page n'existe pas.</p>
        <Link href="/login" className="btn-primary inline-flex">← Retour à l'accueil</Link>
      </div>
    </div>
  )
}
