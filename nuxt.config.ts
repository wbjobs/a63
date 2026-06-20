import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const currentDir = dirname(fileURLToPath(import.meta.url))

export default defineNuxtConfig({
  devtools: { enabled: true },
  modules: ['@nuxtjs/tailwindcss'],
  runtimeConfig: {
    oauth: {
      github: {
        clientId: process.env.GITHUB_CLIENT_ID || '',
        clientSecret: process.env.GITHUB_CLIENT_SECRET || '',
      },
    },
    databaseUrl: process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/release_pulse',
    redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
    session: {
      password: process.env.SESSION_SECRET || 'change-me-in-production-this-needs-to-be-32-chars',
      name: 'release-pulse-session',
    },
    public: {
      githubClientId: process.env.GITHUB_CLIENT_ID || '',
    },
  },
  nitro: {
    alias: {
      '~server': resolve(currentDir, 'server'),
    },
  },
  css: ['~/assets/css/main.css'],
  app: {
    head: {
      title: 'Release Pulse - 追踪 GitHub 发布节奏',
      meta: [
        { name: 'description', content: '用热力图可视化你的软件版本演进' },
      ],
    },
  },
  compatibilityDate: '2025-01-01',
})
