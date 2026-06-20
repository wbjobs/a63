import { defineEventHandler } from 'h3'
import { eq, desc, sql } from 'drizzle-orm'
import { useDb } from '~server/utils/db'
import { projects, releases } from '~server/utils/schema'
import { getUserSession } from '~server/utils/session'

export default defineEventHandler(async (event) => {
  const session = getUserSession(event)
  if (!session?.user) {
    throw createError({ statusCode: 401, message: '未登录' })
  }

  const db = useDb()

  const userProjects = await db
    .select({
      id: projects.id,
      repoOwner: projects.repoOwner,
      repoName: projects.repoName,
      fullName: projects.fullName,
      lastSyncAt: projects.lastSyncAt,
      createdAt: projects.createdAt,
    })
    .from(projects)
    .where(eq(projects.userId, session.user.id))
    .orderBy(desc(projects.createdAt))

  const enrichedProjects = await Promise.all(
    userProjects.map(async (project) => {
      const stats = await db
        .select({
          major: sql<number>`count(*) filter (where ${releases.versionType} = 'major')`,
          minor: sql<number>`count(*) filter (where ${releases.versionType} = 'minor')`,
          patch: sql<number>`count(*) filter (where ${releases.versionType} = 'patch')`,
          prerelease: sql<number>`count(*) filter (where ${releases.versionType} = 'prerelease')`,
          total: sql<number>`count(*)`,
          latestTag: sql<string | null>`(select tag_name from "release" where project_id = ${project.id} order by published_at desc limit 1)`,
        })
        .from(releases)
        .where(eq(releases.projectId, project.id))

      return {
        ...project,
        stats: stats[0] || { major: 0, minor: 0, patch: 0, prerelease: 0, total: 0, latestTag: null },
      }
    }),
  )

  return enrichedProjects
})
