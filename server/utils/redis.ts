import Redis from 'ioredis'

let redisClient: Redis | null = null

export function useRedis(): Redis {
  if (!redisClient) {
    const config = useRuntimeConfig()
    const redisUrl = process.env.REDIS_URL || config.redisUrl || 'redis://localhost:6379'

    redisClient = new Redis(redisUrl, {
      maxRetriesPerRequest: 3,
      enableReadyCheck: false,
      lazyConnect: true,
    })

    redisClient.on('error', (err) => {
      console.error('[Redis] Connection error:', err.message)
    })

    redisClient.on('connect', () => {
      console.log('[Redis] Connected successfully')
    })
  }

  return redisClient
}

const CACHE_PREFIX = 'npm:advisory:'
const CACHE_TTL = 24 * 60 * 60

export async function getAdvisoryCache(key: string): Promise<string | null> {
  try {
    const redis = useRedis()
    return await redis.get(CACHE_PREFIX + key)
  } catch (err) {
    console.warn('[Redis] Get cache failed:', (err as Error).message)
    return null
  }
}

export async function setAdvisoryCache(key: string, value: string, ttl: number = CACHE_TTL): Promise<void> {
  try {
    const redis = useRedis()
    await redis.set(CACHE_PREFIX + key, value, 'EX', ttl)
  } catch (err) {
    console.warn('[Redis] Set cache failed:', (err as Error).message)
  }
}

export async function disconnectRedis(): Promise<void> {
  if (redisClient) {
    await redisClient.quit()
    redisClient = null
  }
}
