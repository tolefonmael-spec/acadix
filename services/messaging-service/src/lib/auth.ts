import jwt from 'jsonwebtoken'
const JWT_SECRET = process.env.JWT_SECRET ?? 'change_me_in_production'

export interface JwtUser {
  user_id: string
  email: string
  role: string
  school_id: string | null
  permissions: string[]
}

export function getAuth(request: any): JwtUser | null {
  try {
    const auth = request.headers.authorization
    if (!auth?.startsWith('Bearer ')) return null
    return jwt.verify(auth.slice(7), JWT_SECRET) as JwtUser
  } catch { return null }
}
