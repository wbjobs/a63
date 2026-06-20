import { defineEventHandler, getRouterParam, getQuery, createError } from 'h3'
import { eq, and, or, like, sql } from 'drizzle-orm'
import { useDb } from '~server/utils/db'
import { releaseNotes } from '~server/utils/schema'
import { getUserSession } from '~server/utils/session'

export default defineEventHandler(async (event) => {
  const session = getUserSession(event)
  if (!session?.user) {
    throw createError({ statusCode: 401, message: '未登录' })
  }

  const projectId = getRouterParam(event, 'id')
  if (!projectId) throw createError({ statusCode: 400, message: '缺少项目 ID' })

  const query = getQuery(event)
  const q = (query.q as string || '').trim()
  if (!q) {
    throw createError({ statusCode: 400, message: '搜索关键词不能为空' })
  }

  const db = useDb()

  const results = await db
    .select()
    .from(releaseNotes)
    .where(
      and(
        eq(releaseNotes.projectId, projectId),
        or(
          like(releaseNotes.content, `%${q}%`),
          like(releaseNotes.date, `%${q}%`),
        ),
      ),
    )
    .orderBy(releaseNotes.date)

  return results.map((note) => ({
    ...note,
    highlight: note.content.toLowerCase().includes(q.toLowerCase()),
  }))
})
