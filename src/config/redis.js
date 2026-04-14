const Redis = require('ioredis')

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379'

const redisClient = new Redis(REDIS_URL, {
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
  lazyConnect: true, // Connect on first command
  retryStrategy: (times) => {
    if (times > 3) {
      console.error(`Redis connection failed after ${times} attempts`)
      return null // stop retrying
    }
    return Math.min(times * 100, 3000)
  },
})

const invalidateAnalytics = async (schoolId) => {
  const pattern = `analytics:${schoolId}:*`
  const keys = await redisClient.keys(pattern)
  if (keys.length) await redisClient.del(keys)
}

redisClient.on('connect', () => console.log('Redis client connected'))
redisClient.on('error', (err) => console.error('Redis Client Error', err))

module.exports = { redisClient, invalidateAnalytics }
