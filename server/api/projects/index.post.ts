import { defineEventHandler, readBody, createError } from 'h3'
import { eq } from 'drizzle-orm'
import { useDb } from '~server/utils/db'
import { projects } from '~server/utils/schema'
import { getUserSession } from '~server/utils/session'
import { validateGitHubRepo } from '~server/utils/github'
import { syncProjectReleases } from '~server/utils/sync'

export default defineEventHandler(async (event) => {
  const session = getUserSession(event)
  if (!session?.user) {
    throw createError({ statusCode: 401, message: '未登录' })
  }

  const body = await readBody(event) as { repoOwner?: string; repoName?: string; fullName?: string }
  let repoOwner = body.repoOwner
  let repoName = body.repoName

  if (body.fullName && !repoOwner && !repoName) {
    const parts = body.fullName.split('/')
    if (parts.length !== 2) {
      throw createError({ statusCode: 400, message: '仓库格式应为 owner/repo' })
    }
    repoOwner = parts[0].trim()
    repoName = parts[1].trim()
  }

  if (!repoOwner || !repoName) {
    throw createError({ statusCode: 400, message: '缺少仓库信息' })
  }

  const config = useRuntimeConfig()
  const token = process.env.GITHUB_TOKEN || config.oauth.github.clientSecret
  const valid = await validateGitHubRepo(repoOwner, repoName, token)
  if (!valid) {
    throw createError({ statusCode: 404, message: 'GitHub 仓库不存在或无法访问' })
  }

  const fullName = `${repoOwner}/${repoName}`
  const db = useDb()

  const existing = await db
    .select()
    .from(projects)
    .where(eq(projects.fullName, fullName))
    .limit(1)

  if (existing.length > 0) {
    throw createError({ statusCode: 409, message: '该项目已存在' })
  }

  const [newProject] = await db
    .insert(projects)
    .values({
      userId: session.user.id,
      repoOwner,
      repoName,
      fullName,
    })
    .returning()

  try {
    await syncProjectReleases(newProject.id)
  } catch (err) {
    console.error('首次同步失败:', err)
  }

  return newProject
})
