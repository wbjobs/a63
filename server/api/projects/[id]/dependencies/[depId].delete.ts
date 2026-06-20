import { eq } from 'drizzle-orm'
import { useDb } from '~server/utils/db'
import { projects, projectDependencies, releases, vulnerabilities } from '~server/utils/schema'
import { getUserSession } from '~server/utils/session'

export default defineEventHandler(async (event) => {
  const session = await getUserSession(event)
  if (!session) {
    throw createError({ statusCode: 401, message: '未登录' })
  }

  const projectId = getRouterParam(event, 'id')
  const depId = getRouterParam(event, 'depId')

  if (!projectId || !depId) {
    throw createError({ statusCode: 400, message: '参数错误' })
  }

  const db = useDb()
  const [project] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1)

  if (!project) {
    throw createError({ statusCode: 404, message: '项目不存在' })
  }

  if (project.userId !== session.userId) {
    throw createError({ statusCode: 403, message: '无权访问此项目' })
  }

  const [dep] = await db.select().from(projectDependencies).where(eq(projectDependencies.id, depId)).limit(1)
  if (!dep || dep.projectId !== projectId) {
    throw createError({ statusCode: 404, message: '依赖不存在' })
  }

  await db.delete(projectDependencies).where(eq(projectDependencies.id, depId))

  const projectReleases = await db
    .select({ id: releases.id })
    .from(releases)
    .where(eq(releases.projectId, projectId))

  const releaseIds = projectReleases.map((r) => r.id)
  if (releaseIds.length > 0) {
    await db
      .delete(vulnerabilities)
      .where(
        sql`${vulnerabilities.releaseId} IN ${releaseIds} AND ${vulnerabilities.packageName} = ${dep.name}`,
      )

    await db
      .update(releases)
      .set({
        vulnerabilityCount: sql`(
          SELECT COUNT(*) FROM ${vulnerabilities}
          WHERE ${vulnerabilities.releaseId} = ${releases.id}
        )`,
      })
      .where(eq(releases.projectId, projectId))
  }

  return { success: true }
})
