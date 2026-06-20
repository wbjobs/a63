<template>
  <div class="bg-bg-secondary border border-border rounded-xl p-6 overflow-x-auto">
    <div class="min-w-[720px]">
      <div class="flex gap-1 mb-1 pl-10">
        <div
          v-for="(month, i) in monthLabels"
          :key="i"
          class="text-xs text-text-secondary"
          :style="{ width: `${month.weeks * cellSize + (month.weeks - 1) * gap}px` }"
        >
          {{ month.label }}
        </div>
      </div>

      <div class="flex gap-1">
        <div class="flex flex-col gap-1 pr-2 shrink-0">
          <div
            v-for="day in dayLabels"
            :key="day.index"
            class="flex items-center text-xs text-text-secondary"
            :style="{ height: `${cellSize}px` }"
          >
            {{ day.label }}
          </div>
        </div>

        <div class="flex gap-[2px]">
          <div
            v-for="(week, wi) in weeks"
            :key="wi"
            class="flex flex-col gap-[2px]"
          >
            <div
              v-for="(day, di) in week.days"
              :key="di"
              class="relative group"
            >
              <div
                :class="[
                  'rounded-sm transition-colors cursor-pointer',
                  day.date ? 'hover:ring-1 hover:ring-accent/50' : '',
                ]"
                :style="{
                  width: `${cellSize}px`,
                  height: `${cellSize}px`,
                  backgroundColor: day.date ? getCellColor(day) : 'transparent',
                }"
                @click="day.date && day.hasReleases && $emit('select-date', day.date)"
              />

              <div
                v-if="day.date && day.hasReleases"
                class="absolute inset-0 flex items-center justify-center pointer-events-none"
              >
                <span
                  v-if="day.hasVulnerability"
                  class="absolute rounded-full bg-red-500/30 animate-pulse"
                  :style="{
                    width: `${cellSize + 2}px`,
                    height: `${cellSize + 2}px`,
                    boxShadow: '0 0 8px 2px rgba(248, 81, 73, 0.6)',
                  }"
                />
                <span
                  class="rounded-full relative"
                  :style="{
                    width: `${dotSize}px`,
                    height: `${dotSize}px`,
                    backgroundColor: getDotColor(day),
                    boxShadow: day.hasVulnerability ? '0 0 4px 1px rgba(248, 81, 73, 0.8)' : 'none',
                  }"
                />
              </div>

              <div
                v-if="day.date"
                class="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 bg-bg-tertiary border border-border rounded-lg shadow-xl text-xs whitespace-nowrap pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-10"
              >
                <p class="font-mono text-text">{{ day.date }}</p>
                <p v-if="day.releases?.length" class="text-text-secondary mt-1">
                  {{ day.releases.map((r: any) => r.tagName).join(', ') }}
                </p>
                <p v-else class="text-text-secondary mt-1">无 Release</p>
                <p v-if="day.hasVulnerability" class="text-red-400 mt-1">
                  ⚠️ {{ day.vulnerabilityCount }} 个安全漏洞
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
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

const props = defineProps<{
  data: Record<string, CalendarRelease[]> | null
  year: number
}>()

const emit = defineEmits<{
  'select-date': [date: string]
}>()

const cellSize = 13
const dotSize = 7
const gap = 2

interface CalendarDay {
  date: string | null
  releases: CalendarRelease[] | null
  hasReleases: boolean
  dominantType: string | null
  hasVulnerability: boolean
  vulnerabilityCount: number
}

const weeks = computed(() => {
  const result: { days: CalendarDay[] }[] = []
  const startDate = new Date(props.year, 0, 1)
  const dayOfWeek = startDate.getDay()
  const firstSunday = new Date(startDate)
  firstSunday.setDate(startDate.getDate() - dayOfWeek)

  const currentDate = new Date(firstSunday)
  let currentWeek: CalendarDay[] = []

  while (true) {
    const dateStr = formatDate(currentDate)
    const isInYear = currentDate.getFullYear() === props.year
    const releases = props.data?.[dateStr] || null
    const vulnerabilityCount = releases?.reduce((sum, r) => sum + r.vulnerabilityCount, 0) || 0

    currentWeek.push({
      date: isInYear ? dateStr : null,
      releases,
      hasReleases: !!releases?.length,
      dominantType: getDominantType(releases),
      hasVulnerability: vulnerabilityCount > 0,
      vulnerabilityCount,
    })

    if (currentWeek.length === 7) {
      const hasAnyInYear = currentWeek.some((d) => d.date !== null)
      if (hasAnyInYear) {
        result.push({ days: [...currentWeek] })
      }
      currentWeek = []
    }

    currentDate.setDate(currentDate.getDate() + 1)
    if (currentDate.getFullYear() > props.year && currentWeek.length === 0) break
    if (currentDate.getFullYear() > props.year + 1) break
  }

  return result
})

const monthLabels = computed(() => {
  const labels: { label: string; weeks: number }[] = []
  let currentMonth = -1
  let weekCount = 0

  for (const week of weeks.value) {
    const firstDayWithDate = week.days.find((d) => d.date)
    if (firstDayWithDate?.date) {
      const month = new Date(firstDayWithDate.date).getMonth()
      if (month !== currentMonth) {
        if (currentMonth !== -1) {
          labels.push({ label: getMonthName(currentMonth), weeks: weekCount })
        }
        currentMonth = month
        weekCount = 1
      } else {
        weekCount++
      }
    }
  }

  if (currentMonth !== -1) {
    labels.push({ label: getMonthName(currentMonth), weeks: weekCount })
  }

  return labels
})

const dayLabels = [
  { index: 1, label: '一' },
  { index: 3, label: '三' },
  { index: 5, label: '五' },
]

function formatDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function getMonthName(month: number): string {
  return ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'][month]
}

function getDominantType(
  releases: CalendarRelease[] | null,
): string | null {
  if (!releases?.length) return null
  const priority = ['major', 'minor', 'patch', 'prerelease']
  for (const type of priority) {
    if (releases.some((r) => r.versionType === type)) return type
  }
  return null
}

function getCellColor(day: CalendarDay): string {
  if (!day.hasReleases) return '#161B22'
  return '#21262D'
}

function getDotColor(day: CalendarDay): string {
  if (!day.dominantType) return '#8B949E'
  switch (day.dominantType) {
    case 'major': return '#F85149'
    case 'minor': return '#D29922'
    case 'patch': return '#238636'
    case 'prerelease': return '#8B949E'
    default: return '#8B949E'
  }
}
</script>
