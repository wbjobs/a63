import { defineEventHandler, getRouterParam, getQuery, createError } from 'h3'
import { eq, sql } from 'drizzle-orm'
import { useDb } from '~server/utils/db'
import { releases } from '~server/utils/schema'
import { getUserSession } from '~server/utils/session'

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

  const calendarData = await db
    .select({
      date: sql<string>`date_trunc('day', ${releases.publishedAt})::date::text`,
      tagName: releases.tagName,
      versionType: releases.versionType,
      isPrerelease: releases.isPrerelease,
    })
    .from(releases)
    .where(
      sql`${releases.projectId} = ${id} and extract(year from ${releases.publishedAt}) = ${year}`,
    )
    .orderBy(releases.publishedAt)

  const grouped: Record<string, { tagName: string; versionType: string; isPrerelease: boolean }[]> = {}
  for (const item of calendarData) {
    if (!grouped[item.date]) {
      grouped[item.date] = []
    }
    grouped[item.date].push({
      tagName: item.tagName,
      versionType: item.versionType,
      isPrerelease: item.isPrerelease,
    })
  }

  return grouped
})
