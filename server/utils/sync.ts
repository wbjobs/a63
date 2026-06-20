import { eq, inArray } from 'drizzle-orm'
import { sql } from 'drizzle-orm'
import { useDb } from '~server/utils/db'
import { projects, releases, vulnerabilities, projectDependencies } from '~server/utils/schema'
import { fetchGitHubReleases, GitHubRateLimitError } from '~server/utils/github'
import type { GitHubRelease, FetchReleasesResult } from '~server/utils/github'
import { parseSemVer } from '~server/utils/semver'
import { scanDependenciesForVulnerabilities } from '~server/utils/vulnerability'
import type { VulnerabilityInfo } from '~server/utils/vulnerability'

export interface SyncResult {
  projectId: string
  fullName: string
  synced: number
  total: number
  notModified: boolean
  rateLimitRemaining: number | null
  error?: string
  rateLimitError?: boolean
  rateLimitResetAt?: Date
  lastSuccessfulReleaseDate?: Date | null
  hasMore: boolean
}

const BATCH_SIZE = 100

function buildUpsertValues(projectId: string, ghReleases: GitHubRelease[]) {
  return ghReleases.map((gh) => {
    const semver = parseSemVer(gh.tag_name)
    return {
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
    }
  })
}

async function upsertReleasesBatch(db: ReturnType<typeof useDb>, projectId: string, batch: GitHubRelease[]) {
  if (batch.length === 0) return 0

  const values = buildUpsertValues(projectId, batch)

  await db.insert(releases).values(values).onConflictDoUpdate({
    target: [releases.projectId, releases.githubId],
    set: {
      tagName: sql`excluded.tag_name`,
      name: sql`excluded.name`,
      body: sql`excluded.body`,
      isPrerelease: sql`excluded.is_prerelease`,
      publishedAt: sql`excluded.published_at`,
      semverMajor: sql`excluded.semver_major`,
      semverMinor: sql`excluded.semver_minor`,
      semverPatch: sql`excluded.semver_patch`,
      versionType: sql`excluded.version_type`,
    },
  })

  return batch.length
}

async function resolvePackageVersions(
  packageNames: string[],
  publishedAt: Date,
): Promise<{ name: string; version: string }[]> {
  const results: { name: string; version: string }[] = []

  for (const name of packageNames) {
    try {
      const res = await fetch(`https://registry.npmjs.org/${encodeURIComponent(name)}`)
      if (!res.ok) continue

      const data = (await res.json()) as any
      const timeEntries = Object.entries(data.time || {})
        .filter(([ver]) => ver !== 'created' && ver !== 'modified' && data.versions?.[ver])
        .sort(([, a], [, b]) => new Date(b as string).getTime() - new Date(a as string).getTime())

      const publishedTime = publishedAt.getTime()
      let closestVersion = data['dist-tags']?.latest
      let minDiff = Infinity

      for (const [version, timeStr] of timeEntries) {
        const t = new Date(timeStr as string).getTime()
        if (t <= publishedTime) {
          const diff = publishedTime - t
          if (diff < minDiff) {
            minDiff = diff
            closestVersion = version
          }
        }
      }

      if (closestVersion) {
        results.push({ name, version: closestVersion })
      }
    } catch (err) {
      console.warn(`解析包版本失败 ${name}:`, (err as Error).message)
    }
  }

  return results
}

export async function scanVulnerabilitiesForProject(projectId: string): Promise<number> {
  const db = useDb()

  const deps = await db.select().from(projectDependencies).where(eq(projectDependencies.projectId, projectId))
  if (deps.length === 0) return 0

  const projectReleases = await db
    .select({ id: releases.id, publishedAt: releases.publishedAt })
    .from(releases)
    .where(eq(releases.projectId, projectId))
    .orderBy(releases.publishedAt)

  if (projectReleases.length === 0) return 0

  let totalVulns = 0

  for (const r of projectReleases) {
    const pkgVersions = await resolvePackageVersions(
      deps.map((d) => d.name),
      r.publishedAt,
    )

    if (pkgVersions.length === 0) continue

    const vulns = await scanDependenciesForVulnerabilities(pkgVersions)

    if (vulns.length > 0) {
      await db.delete(vulnerabilities).where(eq(vulnerabilities.releaseId, r.id))

      const vulnValues = vulns.map((v) => ({
        releaseId: r.id,
        projectId,
        packageName: v.packageName,
        versionRange: v.versionRange,
        cveId: v.cveId,
        ghsaId: v.ghsaId,
        severity: v.severity,
        title: v.title,
        description: v.description,
        publishedAt: v.publishedAt ? new Date(v.publishedAt) : null,
      }))

      await db.insert(vulnerabilities).values(vulnValues)
      totalVulns += vulns.length

      await db.update(releases).set({ vulnerabilityCount: vulns.length }).where(eq(releases.id, r.id))
    } else {
      await db.update(releases).set({ vulnerabilityCount: 0 }).where(eq(releases.id, r.id))
    }
  }

  return totalVulns
}

export function asyncScanVulnerabilities(projectId: string): void {
  setTimeout(async () => {
    try {
      console.log(`[Vulnerability Scan] 开始异步扫描项目 ${projectId}`)
      const count = await scanVulnerabilitiesForProject(projectId)
      console.log(`[Vulnerability Scan] 项目 ${projectId} 扫描完成，共发现 ${count} 个漏洞`)
    } catch (err) {
      console.error(`[Vulnerability Scan] 项目 ${projectId} 扫描失败:`, (err as Error).message)
    }
  }, 100)
}

export async function syncProjectReleases(projectId: string): Promise<SyncResult> {
  const db = useDb()
  const config = useRuntimeConfig()

  const [project] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1)
  if (!project) {
    throw createError({ statusCode: 404, message: '项目不存在' })
  }

  const token = process.env.GITHUB_TOKEN || config.oauth.github.clientSecret
  const sinceDate = project.lastSuccessfulReleaseDate ?? undefined
  const etag = project.releasesEtag ?? undefined

  let fetchResult: FetchReleasesResult

  try {
    fetchResult = await fetchGitHubReleases(project.repoOwner, project.repoName, {
      token,
      etag,
      sinceDate,
    })
  } catch (error) {
    const isRateLimit = error instanceof GitHubRateLimitError
    const errMsg = error instanceof Error ? error.message : String(error)

    await db.update(projects).set({
      lastSyncStatus: 'failed',
      lastSyncError: errMsg,
      lastFailedAt: new Date(),
      lastSyncAt: new Date(),
      updatedAt: new Date(),
    }).where(eq(projects.id, projectId))

    return {
      projectId,
      fullName: project.fullName,
      synced: 0,
      total: 0,
      notModified: false,
      rateLimitRemaining: null,
      error: errMsg,
      rateLimitError: isRateLimit,
      rateLimitResetAt: isRateLimit ? new Date((error as GitHubRateLimitError).resetAt * 1000) : undefined,
      lastSuccessfulReleaseDate: project.lastSuccessfulReleaseDate,
      hasMore: false,
    }
  }

  if (fetchResult.notModified) {
    await db.update(projects).set({
      lastSyncStatus: 'success',
      lastSyncError: null,
      lastSyncAt: new Date(),
      updatedAt: new Date(),
    }).where(eq(projects.id, projectId))

    return {
      projectId,
      fullName: project.fullName,
      synced: 0,
      total: 0,
      notModified: true,
      rateLimitRemaining: fetchResult.rateLimitRemaining,
      lastSuccessfulReleaseDate: project.lastSuccessfulReleaseDate,
      hasMore: false,
    }
  }

  const { releases: ghReleases, lastPublishedAt, hasMore } = fetchResult
  let synced = 0

  if (ghReleases.length > 0) {
    try {
      await db.transaction(async (tx) => {
        for (let i = 0; i < ghReleases.length; i += BATCH_SIZE) {
          const batch = ghReleases.slice(i, i + BATCH_SIZE)
          const inserted = await upsertReleasesBatch(tx as ReturnType<typeof useDb>, projectId, batch)
          synced += inserted
        }
      })
    } catch (dbError) {
      const errMsg = dbError instanceof Error ? dbError.message : String(dbError)

      await db.update(projects).set({
        releasesEtag: fetchResult.etag,
        lastSyncStatus: 'failed',
        lastSyncError: `DB Error: ${errMsg}`,
        lastFailedAt: new Date(),
        lastSyncAt: new Date(),
        updatedAt: new Date(),
      }).where(eq(projects.id, projectId))

      return {
        projectId,
        fullName: project.fullName,
        synced,
        total: ghReleases.length,
        notModified: false,
        rateLimitRemaining: fetchResult.rateLimitRemaining,
        error: `DB Error: ${errMsg}`,
        lastSuccessfulReleaseDate: project.lastSuccessfulReleaseDate,
        hasMore,
      }
    }
  }

  const newLastDate = lastPublishedAt ?? project.lastSuccessfulReleaseDate

  await db.update(projects).set({
    releasesEtag: fetchResult.etag,
    lastSuccessfulReleaseDate: newLastDate,
    lastSyncStatus: 'success',
    lastSyncError: null,
    lastSyncAt: new Date(),
    updatedAt: new Date(),
  }).where(eq(projects.id, projectId))

  if (ghReleases.length > 0) {
    asyncScanVulnerabilities(projectId)
  }

  return {
    projectId,
    fullName: project.fullName,
    synced,
    total: ghReleases.length,
    notModified: false,
    rateLimitRemaining: fetchResult.rateLimitRemaining,
    lastSuccessfulReleaseDate: newLastDate,
    hasMore,
  }
}

export async function syncAllProjects() {
  const db = useDb()
  const allProjects = await db.select().from(projects)

  const results: SyncResult[] = []
  for (const project of allProjects) {
    try {
      const result = await syncProjectReleases(project.id)
      results.push(result)

      if (result.rateLimitError) {
        console.warn(`Rate limit reached after ${project.fullName}, stopping sync. Reset at ${result.rateLimitResetAt?.toISOString()}`)
        break
      }
    } catch (error) {
      console.error(`同步失败 ${project.fullName}:`, error)
      results.push({
        projectId: project.id,
        fullName: project.fullName,
        synced: 0,
        total: 0,
        notModified: false,
        rateLimitRemaining: null,
        error: error instanceof Error ? error.message : String(error),
        lastSuccessfulReleaseDate: project.lastSuccessfulReleaseDate,
        hasMore: false,
      })
    }
  }

  return results
}
