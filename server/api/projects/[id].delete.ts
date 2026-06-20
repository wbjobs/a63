import { defineEventHandler, getRouterParam, createError } from 'h3'
import { eq, and } from 'drizzle-orm'
import { useDb } from '~server/utils/db'
import { projects } from '~server/utils/schema'
import { getUserSession } from '~server/utils/session'

export default defineEventHandler(async (event) => {
  const session = getUserSession(event)
  if (!session?.user) {
    throw createError({ statusCode: 401, message: '未登录' })
  }

  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, message: '缺少项目 ID' })

  const db = useDb()
  const [project] = await db
    .select()
    .from(projects)
    .where(and(eq(projects.id, id), eq(projects.userId, session.user.id)))
    .limit(1)

  if (!project) throw createError({ statusCode: 404, message: '项目不存在' })

  await db.delete(projects).where(eq(projects.id, id))

  return { success: true }
})
