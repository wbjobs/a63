interface GitHubRelease {
  id: number
  tag_name: string
  name: string | null
  body: string | null
  prerelease: boolean
  published_at: string
}

export async function fetchGitHubReleases(
  owner: string,
  repo: string,
  token?: string,
): Promise<GitHubRelease[]> {
  const releases: GitHubRelease[] = []
  let page = 1
  const perPage = 100

  while (true) {
    const url = `https://api.github.com/repos/${owner}/${repo}/releases?per_page=${perPage}&page=${page}`
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }

    const res = await fetch(url, { headers })
    if (!res.ok) {
      console.error(`GitHub API error: ${res.status} ${res.statusText}`)
      break
    }

    const data = (await res.json()) as GitHubRelease[]
    if (data.length === 0) break

    releases.push(...data)

    if (data.length < perPage) break
    page++
  }

  return releases
}

export async function validateGitHubRepo(
  owner: string,
  repo: string,
  token?: string,
): Promise<boolean> {
  const url = `https://api.github.com/repos/${owner}/${repo}`
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const res = await fetch(url, { headers })
  return res.ok
}
