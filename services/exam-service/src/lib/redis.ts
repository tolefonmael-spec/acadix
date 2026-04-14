// services/exam-service/src/lib/redis.ts
// Redis est optionnel — si absent, les sessions d'examen sont gérées en mémoire
import Redis from 'ioredis'

let redisClient: Redis | null = null

function createRedis(): Redis | null {
  const host = process.env.REDIS_HOST ?? 'localhost'
  const port = parseInt(process.env.REDIS_PORT ?? '6379')
  const password = process.env.REDIS_PASSWORD

  try {
    const client = new Redis({
      host,
      port,
      password: password || undefined,
      lazyConnect: true,           // Ne pas connecter immédiatement
      enableOfflineQueue: false,   // Pas de file d'attente si hors ligne
      retryStrategy: () => null,   // Ne pas réessayer indéfiniment
      maxRetriesPerRequest: 1,
    })

    client.on('error', (err) => {
      // Log discret — ne pas planter le service
      if (process.env.NODE_ENV !== 'test') {
        console.warn(`⚠️  Redis non disponible (${err.message}) — mode dégradé actif`)
      }
    })

    return client
  } catch {
    return null
  }
}

// Tentative de connexion au démarrage
redisClient = createRedis()

// Helpers pour stocker les sessions d'examen en Redis ou en mémoire
const memoryStore = new Map<string, string>()

export async function setSession(key: string, value: string, ttlSeconds: number): Promise<void> {
  try {
    if (redisClient) {
      await redisClient.set(key, value, 'EX', ttlSeconds)
      return
    }
  } catch {}
  // Fallback mémoire
  memoryStore.set(key, value)
  setTimeout(() => memoryStore.delete(key), ttlSeconds * 1000)
}

export async function getSession(key: string): Promise<string | null> {
  try {
    if (redisClient) {
      return await redisClient.get(key)
    }
  } catch {}
  return memoryStore.get(key) ?? null
}

export async function deleteSession(key: string): Promise<void> {
  try {
    if (redisClient) {
      await redisClient.del(key)
      return
    }
  } catch {}
  memoryStore.delete(key)
}

export { redisClient }
