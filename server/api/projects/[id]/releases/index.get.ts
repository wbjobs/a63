import { defineEventHandler, getRouterParam, getQuery, createError } from 'h3'
import { eq, desc } from 'drizzle-orm'
import { useDb } from '~server/utils/db'
import { releases } from '~server/utils/schema'
import { getUserSession } from '~server/utils/session'

export default defineEventHandler(async (event) => {
  const session = getUserSession(event)
  if (!session?.user) {
    throw createError({ statusCode: 401, message: '未登录' })
  }

  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, message: '缺少项目 ID' })

  const query = getQuery(event)
  const limit = Math.min(parseInt(query.limit as string) || 50, 100)
  const offset = parseInt(query.offset as string) || 0

  const db = useDb()
  const projectReleases = await db
    .select()
    .from(releases)
    .where(eq(releases.projectId, id))
    .orderBy(desc(releases.publishedAt))
    .limit(limit)
    .offset(offset)

  return projectReleases
})
