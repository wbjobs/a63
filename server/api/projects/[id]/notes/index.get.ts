import { defineEventHandler, getRouterParam, createError } from 'h3'
import { eq } from 'drizzle-orm'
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

  const db = useDb()
  const notes = await db
    .select()
    .from(releaseNotes)
    .where(eq(releaseNotes.projectId, id))
    .orderBy(releaseNotes.date)

  return notes
})
