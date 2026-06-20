import { defineEventHandler, sendRedirect, getQuery, createError } from 'h3'
import { eq } from 'drizzle-orm'
import { useDb } from '~server/utils/db'
import { users } from '~server/utils/schema'
import { setUserSession } from '~server/utils/session'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const query = getQuery(event)
  const code = query.code as string

  if (!code) {
    const githubAuthUrl = `https://github.com/login/oauth/authorize?client_id=${config.oauth.github.clientId}&scope=read:user,user:email`
    return sendRedirect(event, githubAuthUrl)
  }

  const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      client_id: config.oauth.github.clientId,
      client_secret: config.oauth.github.clientSecret,
      code,
    }),
  })

  const tokenData = await tokenRes.json() as { access_token?: string; error?: string }
  if (!tokenData.access_token) {
    throw createError({ statusCode: 400, message: 'GitHub OAuth token exchange failed' })
  }

  const userRes = await fetch('https://api.github.com/user', {
    headers: {
      Authorization: `Bearer ${tokenData.access_token}`,
      Accept: 'application/vnd.github+json',
    },
  })

  const ghUser = await userRes.json() as { id: number; login: string; avatar_url: string }
  const db = useDb()

  const existing = await db
    .select()
    .from(users)
    .where(eq(users.githubId, ghUser.id))
    .limit(1)

  if (existing.length > 0) {
    await db
      .update(users)
      .set({
        username: ghUser.login,
        avatarUrl: ghUser.avatar_url,
        accessToken: tokenData.access_token,
        updatedAt: new Date(),
      })
      .where(eq(users.githubId, ghUser.id))
  } else {
    await db.insert(users).values({
      githubId: ghUser.id,
      username: ghUser.login,
      avatarUrl: ghUser.avatar_url,
      accessToken: tokenData.access_token,
    })
  }

  const [dbUser] = await db
    .select()
    .from(users)
    .where(eq(users.githubId, ghUser.id))
    .limit(1)

  setUserSession(event, {
    user: {
      id: dbUser.id,
      githubId: dbUser.githubId,
      username: dbUser.username,
      avatarUrl: dbUser.avatarUrl,
    },
  })

  return sendRedirect(event, '/dashboard')
})
