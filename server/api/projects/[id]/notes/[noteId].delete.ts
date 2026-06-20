import { defineEventHandler, getRouterParam, createError } from 'h3'
import { eq, and } from 'drizzle-orm'
import { useDb } from '~server/utils/db'
import { releaseNotes } from '~server/utils/schema'
import { getUserSession } from '~server/utils/session'

export default defineEventHandler(async (event) => {
  const session = getUserSession(event)
  if (!session?.user) {
    throw createError({ statusCode: 401, message: '未登录' })
  }

  const projectId = getRouterParam(event, 'id')
  const noteId = getRouterParam(event, 'noteId')
  if (!projectId || !noteId) throw createError({ statusCode: 400, message: '缺少参数' })

  const db = useDb()
  const [note] = await db
    .select()
    .from(releaseNotes)
    .where(and(eq(releaseNotes.id, noteId), eq(releaseNotes.projectId, projectId)))
    .limit(1)

  if (!note) throw createError({ statusCode: 404, message: '备注不存在' })

  await db.delete(releaseNotes).where(eq(releaseNotes.id, noteId))

  return { success: true }
})
