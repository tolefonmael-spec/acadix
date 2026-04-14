'use client'
// Initialise le thème au chargement depuis le localStorage
import { useEffect } from 'react'

export default function ThemeInit() {
  useEffect(() => {
    const stored = localStorage.getItem('acadix-theme')
    if (stored) {
      try {
        const { state } = JSON.parse(stored)
        document.documentElement.setAttribute('data-theme', state.theme ?? 'light')
      } catch {}
    }
  }, [])
  return null
}
