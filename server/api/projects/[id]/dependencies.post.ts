import { eq, sql } from 'drizzle-orm'
import { useDb } from '~server/utils/db'
import { projects, projectDependencies } from '~server/utils/schema'
import { getUserSession } from '~server/utils/session'
import { asyncScanVulnerabilities } from '~server/utils/sync'

interface AddDepBody {
  name: string
  versionConstraint?: string
}

export default defineEventHandler(async (event) => {
  const session = await getUserSession(event)
  if (!session) {
    throw createError({ statusCode: 401, message: '未登录' })
  }

  const projectId = getRouterParam(event, 'id')
  if (!projectId) {
    throw createError({ statusCode: 400, message: '项目ID不能为空' })
  }

  const body = await readBody<AddDepBody>(event)
  if (!body?.name?.trim()) {
    throw createError({ statusCode: 400, message: '依赖名称不能为空' })
  }

  const db = useDb()
  const [project] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1)

  if (!project) {
    throw createError({ statusCode: 404, message: '项目不存在' })
  }

  if (project.userId !== session.userId) {
    throw createError({ statusCode: 403, message: '无权访问此项目' })
  }

  const [dep] = await db
    .insert(projectDependencies)
    .values({
      projectId,
      name: body.name.trim(),
      versionConstraint: body.versionConstraint || null,
    })
    .onConflictDoUpdate({
      target: [projectDependencies.projectId, projectDependencies.name],
      set: {
        versionConstraint: sql`excluded.version_constraint`,
      },
    })
    .returning()

  asyncScanVulnerabilities(projectId)

  return { dependency: dep }
})
