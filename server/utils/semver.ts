export interface SemVerResult {
  major: number
  minor: number
  patch: number
  prerelease: boolean
  versionType: 'major' | 'minor' | 'patch' | 'prerelease'
}

export function parseSemVer(tagName: string): SemVerResult | null {
  const match = tagName.match(/^v?(\d+)\.(\d+)\.(\d+)(?:[-.]?([\w.]+))?$/i)
  if (!match) return null

  const major = parseInt(match[1], 10)
  const minor = parseInt(match[2], 10)
  const patch = parseInt(match[3], 10)
  const preSegment = match[4]
  const isPrerelease = !!preSegment

  let versionType: SemVerResult['versionType']
  if (isPrerelease) {
    versionType = 'prerelease'
  } else if (major > 0 && minor === 0 && patch === 0) {
    versionType = 'major'
  } else if (patch === 0) {
    versionType = 'minor'
  } else {
    versionType = 'patch'
  }

  return { major, minor, patch, prerelease: isPrerelease, versionType }
}
