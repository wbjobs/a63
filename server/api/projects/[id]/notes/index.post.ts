import { defineEventHandler, getRouterParam, readBody, createError } from 'h3'
import { eq, and } from 'drizzle-orm'
import { useDb } from '~server/utils/db'
import { releaseNotes } from '~server/utils/schema'
import { getUserSession } from '~server/utils/session'

export default defineEventHandler(async (event) => {
  const session = getUserSession(event)
  if (!session?.user) {
    throw createError({ statusCode: 401, message: '未登录' })
  }

  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, message: '缺少项目 ID' })

  const body = await readBody(event) as { date: string; content: string }
  if (!body.date || !body.content) {
    throw createError({ statusCode: 400, message: '日期和内容不能为空' })
  }

  const db = useDb()

  const existing = await db
    .select()
    .from(releaseNotes)
    .where(and(eq(releaseNotes.projectId, id), eq(releaseNotes.date, body.date)))
    .limit(1)

  if (existing.length > 0) {
    const [updated] = await db
      .update(releaseNotes)
      .set({ content: body.content, updatedAt: new Date() })
      .where(eq(releaseNotes.id, existing[0].id))
      .returning()

    return updated
  }

  const [created] = await db
    .insert(releaseNotes)
    .values({
      projectId: id,
      date: body.date,
      content: body.content,
    })
    .returning()

  return created
})
