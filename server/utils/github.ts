import type { InferSelectModel } from 'drizzle-orm'

export interface GitHubRelease {
  id: number
  tag_name: string
  name: string | null
  body: string | null
  prerelease: boolean
  published_at: string
}

export interface FetchReleasesResult {
  releases: GitHubRelease[]
  etag: string | null
  notModified: boolean
  rateLimited: boolean
  rateLimitRemaining: number | null
  rateLimitReset: number | null
  lastPublishedAt: Date | null
  hasMore: boolean
}

export class GitHubRateLimitError extends Error {
  public resetAt: number
  constructor(message: string, resetAt: number) {
    super(message)
    this.name = 'GitHubRateLimitError'
    this.resetAt = resetAt
  }
}

function buildHeaders(token?: string, etag?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }
  if (etag) {
    headers['If-None-Match'] = etag
  }
  return headers
}

function parseRateLimit(res: Response): { remaining: number | null; reset: number | null } {
  const remaining = res.headers.get('x-ratelimit-remaining')
  const reset = res.headers.get('x-ratelimit-reset')
  return {
    remaining: remaining ? parseInt(remaining, 10) : null,
    reset: reset ? parseInt(reset, 10) : null,
  }
}

export async function fetchGitHubReleases(
  owner: string,
  repo: string,
  options: {
    token?: string
    etag?: string
    sinceDate?: Date
    maxPages?: number
  } = {},
): Promise<FetchReleasesResult> {
  const { token, etag, sinceDate, maxPages = 20 } = options
  const perPage = 100
  const allReleases: GitHubRelease[] = []
  let currentEtag = etag
  let lastPublishedAt: Date | null = null
  let hasMore = false
  let rateLimitRemaining: number | null = null
  let rateLimitReset: number | null = null

  for (let page = 1; page <= maxPages; page++) {
    const url = `https://api.github.com/repos/${owner}/${repo}/releases?per_page=${perPage}&page=${page}`
    const headers = buildHeaders(token, page === 1 ? currentEtag : undefined)

    let res: Response
    try {
      res = await fetch(url, { headers })
    } catch (fetchErr) {
      console.error(`GitHub API network error (${owner}/${repo}):`, fetchErr)
      throw fetchErr
    }

    const rl = parseRateLimit(res)
    rateLimitRemaining = rl.remaining
    rateLimitReset = rl.reset

    if (res.status === 304) {
      return {
        releases: [],
        etag: currentEtag,
        notModified: true,
        rateLimited: false,
        rateLimitRemaining,
        rateLimitReset,
        lastPublishedAt: null,
        hasMore: false,
      }
    }

    if (res.status === 403 && rl.remaining === 0) {
      const resetTs = rl.reset ?? (Date.now() / 1000 + 3600)
      throw new GitHubRateLimitError(
        `GitHub API rate limit exceeded. Reset at ${new Date(resetTs * 1000).toISOString()}`,
        resetTs,
      )
    }

    if (!res.ok) {
      console.error(`GitHub API error: ${res.status} ${res.statusText} for ${owner}/${repo}`)
      throw new Error(`GitHub API ${res.status}: ${res.statusText}`)
    }

    const pageEtag = res.headers.get('etag')
    if (page === 1 && pageEtag) {
      currentEtag = pageEtag
    }

    const data = (await res.json()) as GitHubRelease[]
    if (data.length === 0) break

    let stopEarly = false
    for (const r of data) {
      const published = new Date(r.published_at)

      if (sinceDate && published <= sinceDate) {
        stopEarly = true
        break
      }

      if (!lastPublishedAt || published > lastPublishedAt) {
        lastPublishedAt = published
      }

      allReleases.push(r)
    }

    if (stopEarly) break
    if (data.length < perPage) break
    if (page === maxPages) {
      hasMore = true
    }
  }

  return {
    releases: allReleases,
    etag: currentEtag,
    notModified: false,
    rateLimited: false,
    rateLimitRemaining,
    rateLimitReset,
    lastPublishedAt,
    hasMore,
  }
}

export async function validateGitHubRepo(
  owner: string,
  repo: string,
  token?: string,
): Promise<boolean> {
  const url = `https://api.github.com/repos/${owner}/${repo}`
  const headers = buildHeaders(token)

  try {
    const res = await fetch(url, { headers })
    return res.ok
  } catch {
    return false
  }
}

export type ProjectModel = InferSelectModel<typeof import('./schema').projects>
