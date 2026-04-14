// src/store/auth.store.ts
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type UserRole = 'SUPER_ADMIN' | 'SCHOOL_DIRECTOR' | 'SCHOOL_ADMIN' | 'TEACHER' | 'STUDENT' | 'PARENT'

export interface AuthUser {
  id: string
  email: string
  first_name: string
  last_name: string
  role: UserRole
  status?: string
  avatar_url?: string
  permissions?: string[]
  staff_role?: { id: string; name: string; permissions: string[] } | null
  school?: {
    id: string
    name: string
    subdomain: string
    logo_url?: string
  } | null
}

interface AuthState {
  user: AuthUser | null
  token: string | null
  isAuthenticated: boolean
  setAuth: (user: AuthUser, token: string) => void
  logout: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      setAuth: (user, token) => set({ user, token, isAuthenticated: true }),
      logout: () => set({ user: null, token: null, isAuthenticated: false }),
    }),
    {
      name: 'acadix-auth',
      partialize: (s) => ({ user: s.user, token: s.token, isAuthenticated: s.isAuthenticated }),
    }
  )
)
