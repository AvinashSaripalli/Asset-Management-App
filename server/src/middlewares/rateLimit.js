import rateLimit from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import { createClient } from 'redis';
import { env } from '../config/env.js';

// When REDIS_URL is configured, share rate-limit counters across API replicas.
// If Redis is unreachable at boot, fall back to per-process memory so the API
// still starts; `passOnStoreError` keeps requests flowing if Redis drops later.
let redisClient = null;

if (env.REDIS_URL) {
  const client = createClient({
    url: env.REDIS_URL,
    socket: {
      connectTimeout: 3000,
      reconnectStrategy: (retries) => (retries > 3 ? false : Math.min(retries * 200, 1000)),
    },
  });
  client.on('error', (error) => console.error('[rate-limit] Redis error:', error.message));

  try {
    await client.connect();
    redisClient = client;
    console.log('[rate-limit] using Redis-backed store');
  } catch (error) {
    console.error('[rate-limit] Redis unavailable, using in-memory store:', error.message);
    try {
      client.destroy();
    } catch {
      /* already closed */
    }
    redisClient = null;
  }
}

function storeFor(prefix) {
  if (!redisClient) return undefined;
  return new RedisStore({
    prefix,
    sendCommand: (...args) => redisClient.sendCommand(args),
  });
}

const jsonHandler = (message) => (_req, res) => {
  res.status(429).json({ message });
};

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  passOnStoreError: true,
  store: storeFor('rl:api:'),
  handler: jsonHandler('Too many requests. Please slow down and try again shortly.'),
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: false,
  passOnStoreError: true,
  store: storeFor('rl:auth:'),
  handler: jsonHandler('Too many sign-in attempts. Please try again in a few minutes.'),
});

export const mfaLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: true,
  legacyHeaders: false,
  passOnStoreError: true,
  store: storeFor('rl:mfa:'),
  handler: jsonHandler('Too many verification attempts. Please try again later.'),
});

export async function disconnectRateLimitRedis() {
  if (!redisClient) return;
  try {
    await redisClient.quit();
  } catch {
    redisClient.destroy();
  }
  redisClient = null;
}
