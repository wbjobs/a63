import { defineEventHandler, getRouterParam, getQuery, createError } from 'h3'
import { eq, sql, desc } from 'drizzle-orm'
import { useDb } from '~server/utils/db'
import { releases, vulnerabilities } from '~server/utils/schema'
import { getUserSession } from '~server/utils/session'

interface VulnerabilitySummary {
  id: string
  packageName: string
  cveId: string | null
  ghsaId: string | null
  severity: string
  title: string
}

interface CalendarRelease {
  id: string
  tagName: string
  versionType: string
  isPrerelease: boolean
  vulnerabilityCount: number
  vulnerabilities: VulnerabilitySummary[]
}

export default defineEventHandler(async (event) => {
  const session = getUserSession(event)
  if (!session?.user) {
    throw createError({ statusCode: 401, message: '未登录' })
  }

  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, message: '缺少项目 ID' })

  const query = getQuery(event)
  const year = parseInt(query.year as string) || new Date().getFullYear()

  const db = useDb()

  const releasesData = await db
    .select({
      id: releases.id,
      date: sql<string>`date_trunc('day', ${releases.publishedAt})::date::text`,
      tagName: releases.tagName,
      versionType: releases.versionType,
      isPrerelease: releases.isPrerelease,
      vulnerabilityCount: releases.vulnerabilityCount,
    })
    .from(releases)
    .where(
      sql`${releases.projectId} = ${id} and extract(year from ${releases.publishedAt}) = ${year}`,
    )
    .orderBy(releases.publishedAt)

  const releaseIds = releasesData.map((r) => r.id)

  const grouped: Record<string, CalendarRelease[]> = {}

  if (releaseIds.length > 0) {
    const vulnsData = await db
      .select({
        releaseId: vulnerabilities.releaseId,
        id: vulnerabilities.id,
        packageName: vulnerabilities.packageName,
        cveId: vulnerabilities.cveId,
        ghsaId: vulnerabilities.ghsaId,
        severity: vulnerabilities.severity,
        title: vulnerabilities.title,
      })
      .from(vulnerabilities)
      .where(eq(vulnerabilities.projectId, id))
      .orderBy(desc(vulnerabilities.severity), vulnerabilities.packageName)

    const vulnsByRelease = new Map<string, VulnerabilitySummary[]>()
    for (const v of vulnsData) {
      if (!vulnsByRelease.has(v.releaseId)) {
        vulnsByRelease.set(v.releaseId, [])
      }
      vulnsByRelease.get(v.releaseId)!.push({
        id: v.id,
        packageName: v.packageName,
        cveId: v.cveId,
        ghsaId: v.ghsaId,
        severity: v.severity,
        title: v.title,
      })
    }

    for (const item of releasesData) {
      if (!grouped[item.date]) {
        grouped[item.date] = []
      }
      grouped[item.date].push({
        id: item.id,
        tagName: item.tagName,
        versionType: item.versionType,
        isPrerelease: item.isPrerelease,
        vulnerabilityCount: item.vulnerabilityCount,
        vulnerabilities: vulnsByRelease.get(item.id) || [],
      })
    }
  }

  return grouped
})
