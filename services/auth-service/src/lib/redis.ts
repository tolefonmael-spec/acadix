// services/auth-service/src/lib/redis.ts
// Redis optionnel — si absent, le service tourne quand même
import Redis from 'ioredis'

const host = process.env.REDIS_HOST ?? 'localhost'
const port = parseInt(process.env.REDIS_PORT ?? '6379')
const password = process.env.REDIS_PASSWORD

export const redis = new Redis({
  host,
  port,
  password: password || undefined,
  lazyConnect: true,
  enableOfflineQueue: false,
  retryStrategy: () => null,
  maxRetriesPerRequest: 1,
})

redis.on('error', () => {
  // Silencieux — Redis est optionnel pour l'auth en dev
})

// Stubs pour le rate limiting — fonctionnent sans Redis
const memStore = new Map<string, { count: number; expires: number }>()

export const rateLimiter = {
  async checkLoginAttempts(key: string): Promise<number> {
    try {
      const val = await redis.incr(`login:${key}`)
      if (val === 1) await redis.expire(`login:${key}`, 900) // 15 min
      return val
    } catch {
      // Fallback mémoire
      const now = Date.now()
      const entry = memStore.get(key)
      if (!entry || entry.expires < now) {
        memStore.set(key, { count: 1, expires: now + 900000 })
        return 1
      }
      entry.count++
      return entry.count
    }
  },
  async resetLoginAttempts(key: string): Promise<void> {
    try { await redis.del(`login:${key}`) } catch {}
    memStore.delete(key)
  },
}

export const sessionStore = {
  async set(key: string, value: string, ttl: number): Promise<void> {
    try { await redis.set(`session:${key}`, value, 'EX', ttl) } catch {}
  },
  async get(key: string): Promise<string | null> {
    try { return await redis.get(`session:${key}`) } catch { return null }
  },
  async del(key: string): Promise<void> {
    try { await redis.del(`session:${key}`) } catch {}
  },
}

export const tokenBlacklist = {
  async add(token: string, ttl: number): Promise<void> {
    try { await redis.set(`blacklist:${token}`, '1', 'EX', ttl) } catch {}
  },
  async isBlacklisted(token: string): Promise<boolean> {
    try { return (await redis.exists(`blacklist:${token}`)) === 1 } catch { return false }
  },
}
