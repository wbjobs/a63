import { eq } from 'drizzle-orm'
import { useDb } from '~server/utils/db'
import { projects, projectDependencies } from '~server/utils/schema'
import { getUserSession } from '~server/utils/session'

export default defineEventHandler(async (event) => {
  const session = await getUserSession(event)
  if (!session) {
    throw createError({ statusCode: 401, message: '未登录' })
  }

  const projectId = getRouterParam(event, 'id')
  if (!projectId) {
    throw createError({ statusCode: 400, message: '项目ID不能为空' })
  }

  const db = useDb()
  const [project] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1)

  if (!project) {
    throw createError({ statusCode: 404, message: '项目不存在' })
  }

  if (project.userId !== session.userId) {
    throw createError({ statusCode: 403, message: '无权访问此项目' })
  }

  const deps = await db
    .select()
    .from(projectDependencies)
    .where(eq(projectDependencies.projectId, projectId))
    .orderBy(projectDependencies.name)

  return { dependencies: deps }
})
