import { eq, and } from 'drizzle-orm'
import { fetchGitHubReleases } from './github'
import { parseSemVer } from './semver'

export async function syncProjectReleases(projectId: string) {
  const db = useDb()
  const config = useRuntimeConfig()

  const [project] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1)
  if (!project) throw createError({ statusCode: 404, message: '项目不存在' })

  const token = process.env.GITHUB_TOKEN || config.oauth.github.clientSecret
  const githubReleases = await fetchGitHubReleases(project.repoOwner, project.repoName, token)

  let synced = 0
  for (const gh of githubReleases) {
    const existing = await db
      .select({ id: releases.id })
      .from(releases)
      .where(and(eq(releases.projectId, projectId), eq(releases.githubId, gh.id)))
      .limit(1)

    if (existing.length > 0) continue

    const semver = parseSemVer(gh.tag_name)

    await db.insert(releases).values({
      projectId,
      githubId: gh.id,
      tagName: gh.tag_name,
      name: gh.name,
      body: gh.body,
      isPrerelease: gh.prerelease,
      publishedAt: new Date(gh.published_at),
      semverMajor: semver?.major ?? 0,
      semverMinor: semver?.minor ?? 0,
      semverPatch: semver?.patch ?? 0,
      versionType: semver?.versionType ?? 'patch',
    })

    synced++
  }

  await db
    .update(projects)
    .set({ lastSyncAt: new Date(), updatedAt: new Date() })
    .where(eq(projects.id, projectId))

  return { synced, total: githubReleases.length }
}

export async function syncAllProjects() {
  const db = useDb()
  const allProjects = await db.select().from(projects)

  const results = []
  for (const project of allProjects) {
    try {
      const result = await syncProjectReleases(project.id)
      results.push({ projectId: project.id, fullName: project.fullName, ...result })
    } catch (error) {
      console.error(`同步失败 ${project.fullName}:`, error)
      results.push({ projectId: project.id, fullName: project.fullName, error: String(error) })
    }
  }

  return results
}
