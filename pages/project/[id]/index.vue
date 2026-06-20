<template>
  <div class="p-8">
    <div v-if="pendingProject" class="animate-pulse">
      <div class="h-8 bg-bg-tertiary rounded w-1/3 mb-4" />
      <div class="h-4 bg-bg-tertiary rounded w-1/4 mb-8" />
    </div>

    <template v-else-if="project">
      <div class="flex items-center justify-between mb-8">
        <div class="flex items-center gap-4">
          <NuxtLink
            to="/dashboard"
            class="p-2 text-text-secondary hover:text-text hover:bg-bg-tertiary rounded-lg transition-colors"
          >
            <ArrowLeft class="w-5 h-5" />
          </NuxtLink>
          <div>
            <h1 class="text-3xl font-bold text-text">
              {{ project.repoName }}
            </h1>
            <p class="text-text-secondary font-mono">
              {{ project.repoOwner }}/{{ project.repoName }}
              <span v-if="project.lastSyncAt" class="ml-3 text-sm">
                · {{ formatSyncTime(project.lastSyncAt) }}
              </span>
            </p>
          </div>
        </div>
        <button
          @click="triggerSync"
          :disabled="syncing"
          class="flex items-center gap-2 px-4 py-2 border border-border text-text-secondary rounded-lg hover:bg-bg-tertiary hover:text-text transition-colors disabled:opacity-50"
        >
          <RefreshCw class="w-4 h-4" :class="{ 'animate-spin': syncing }" />
          {{ syncing ? '同步中...' : '同步' }}
        </button>
      </div>

      <div class="mb-8">
        <div class="flex items-center justify-between mb-4">
          <h2 class="text-xl font-semibold text-text">发布热力图</h2>
          <div class="flex items-center gap-2">
            <button
              v-for="y in availableYears"
              :key="y"
              @click="selectedYear = y"
              :class="[
                'px-3 py-1 text-sm rounded-md transition-colors font-mono',
                selectedYear === y
                  ? 'bg-accent text-white'
                  : 'text-text-secondary hover:bg-bg-tertiary hover:text-text',
              ]"
            >
              {{ y }}
            </button>
          </div>
        </div>

        <ReleaseCalendar
          :data="calendarData"
          :year="selectedYear"
          @select-date="handleDateSelect"
        />

        <div class="flex items-center gap-6 mt-4 text-sm text-text-secondary">
          <span class="flex items-center gap-1.5">
            <span class="w-2.5 h-2.5 rounded-full bg-major" /> Major
          </span>
          <span class="flex items-center gap-1.5">
            <span class="w-2.5 h-2.5 rounded-full bg-minor" /> Minor
          </span>
          <span class="flex items-center gap-1.5">
            <span class="w-2.5 h-2.5 rounded-full bg-patch" /> Patch
          </span>
          <span class="flex items-center gap-1.5">
            <span class="w-2.5 h-2.5 rounded-full bg-prerelease" /> Pre-release
          </span>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div class="bg-bg-secondary border border-border rounded-xl p-6">
          <div class="flex items-center justify-between mb-4">
            <h3 class="text-lg font-semibold text-text flex items-center gap-2">
              <Tag class="w-5 h-5" />
              <span v-if="selectedDate">{{ selectedDate }} 的 Release</span>
              <span v-else>选择日期查看 Release</span>
            </h3>
          </div>

          <div v-if="selectedDateReleases.length > 0" class="space-y-4">
            <div
              v-for="release in selectedDateReleases"
              :key="release.id"
              class="p-4 bg-bg-tertiary rounded-lg border border-border"
            >
              <div class="flex items-center gap-2 mb-2">
                <span
                  class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-mono font-semibold"
                  :class="versionBadgeClass(release.versionType)"
                >
                  {{ release.tagName }}
                </span>
                <span v-if="release.isPrerelease" class="px-2 py-0.5 bg-prerelease/15 text-prerelease rounded-full text-xs">
                  Pre-release
                </span>
                <span
                  v-if="release.vulnerabilityCount > 0"
                  class="inline-flex items-center gap-1 px-2 py-0.5 bg-red-500/15 text-red-400 rounded-full text-xs"
                >
                  <AlertTriangle class="w-3 h-3" />
                  {{ release.vulnerabilityCount }} 个漏洞
                </span>
              </div>
              <p v-if="release.name" class="text-text-secondary text-sm mb-2">{{ release.name }}</p>

              <div
                v-if="release.vulnerabilities && release.vulnerabilities.length > 0"
                class="mt-3 pt-3 border-t border-border space-y-2"
              >
                <p class="text-xs font-semibold text-red-400">受影响的依赖：</p>
                <div
                  v-for="v in release.vulnerabilities"
                  :key="v.id"
                  class="flex items-start gap-2 p-2 bg-red-500/5 rounded text-xs"
                >
                  <span
                    class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0"
                    :class="severityBadgeClass(v.severity)"
                  >
                    {{ v.severity.toUpperCase() }}
                  </span>
                  <div class="min-w-0">
                    <p class="text-text font-mono">
                      {{ v.packageName }}
                      <span v-if="v.cveId" class="text-red-400 ml-2">{{ v.cveId }}</span>
                      <span v-else-if="v.ghsaId" class="text-yellow-400 ml-2">{{ v.ghsaId }}</span>
                    </p>
                    <p class="text-text-secondary/70 mt-0.5">{{ v.title }}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div v-else class="text-text-secondary text-sm py-8 text-center">
            {{ selectedDate ? '该日期没有 Release' : '点击热力图中的日期查看详情' }}
          </div>
        </div>

        <div class="space-y-6">
          <div class="bg-bg-secondary border border-border rounded-xl p-6">
            <div class="flex items-center justify-between mb-4">
              <h3 class="text-lg font-semibold text-text flex items-center gap-2">
                <FileText class="w-5 h-5" />
                发布备注
                <span v-if="selectedDate" class="text-sm font-normal text-text-secondary">
                  · {{ selectedDate }}
                </span>
              </h3>
              <button
                v-if="selectedDate && noteContent"
                @click="saveNote"
                :disabled="savingNote"
                class="px-3 py-1.5 bg-accent text-white text-sm rounded-md hover:bg-accent-hover transition-colors disabled:opacity-50"
              >
                {{ savingNote ? '保存中...' : '保存' }}
              </button>
            </div>

            <div v-if="selectedDate">
              <div class="flex gap-2 mb-3">
                <button
                  @click="noteMode = 'edit'"
                  :class="[
                    'px-3 py-1 text-sm rounded-md transition-colors',
                    noteMode === 'edit' ? 'bg-bg-tertiary text-text' : 'text-text-secondary',
                  ]"
                >
                  编辑
                </button>
                <button
                  @click="noteMode = 'preview'"
                  :class="[
                    'px-3 py-1 text-sm rounded-md transition-colors',
                    noteMode === 'preview' ? 'bg-bg-tertiary text-text' : 'text-text-secondary',
                  ]"
                >
                  预览
                </button>
              </div>

              <textarea
                v-if="noteMode === 'edit'"
                v-model="noteContent"
                rows="6"
                class="w-full px-4 py-3 bg-bg-tertiary border border-border rounded-lg text-text placeholder-text-secondary/50 focus:outline-none focus:border-accent transition-colors resize-none font-mono text-sm"
                placeholder="添加 Markdown 备注内容..."
              />
              <div
                v-else
                class="prose prose-invert prose-sm max-w-none min-h-[120px] text-text-secondary"
                v-html="renderedNote"
              />
            </div>

            <div v-else class="text-text-secondary text-sm py-8 text-center">
              选择日期后可添加备注
            </div>
          </div>

          <div class="bg-bg-secondary border border-border rounded-xl p-6">
            <h3 class="text-lg font-semibold text-text flex items-center gap-2 mb-4">
              <Search class="w-5 h-5" />
              搜索备注
            </h3>

            <div class="relative mb-4">
              <Search class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
              <input
                v-model="searchQuery"
                type="text"
                placeholder="搜索备注内容..."
                class="w-full pl-10 pr-4 py-2.5 bg-bg-tertiary border border-border rounded-lg text-text placeholder-text-secondary/50 focus:outline-none focus:border-accent transition-colors text-sm"
                @keyup.enter="searchNotes"
              />
            </div>

            <div v-if="searchResults.length > 0" class="space-y-2 max-h-60 overflow-y-auto">
              <div
                v-for="result in searchResults"
                :key="result.id"
                @click="selectedDate = result.date; loadDateNote()"
                class="p-3 bg-bg-tertiary rounded-lg border border-border cursor-pointer hover:border-accent/50 transition-colors"
              >
                <p class="text-sm font-mono text-accent mb-1">{{ result.date }}</p>
                <p class="text-sm text-text-secondary line-clamp-2">{{ result.content }}</p>
              </div>
            </div>

            <div v-else-if="searchPerformed" class="text-text-secondary text-sm text-center py-4">
              未找到匹配的备注
            </div>
          </div>
        </div>
      </div>

      <div class="mt-8 bg-bg-secondary border border-border rounded-xl p-6">
        <h3 class="text-lg font-semibold text-text flex items-center gap-2 mb-4">
          <Package class="w-5 h-5" />
          依赖管理
          <span class="text-sm font-normal text-text-secondary">
            · 添加后将自动检测每个 Release 发布时的安全漏洞
          </span>
        </h3>

        <div class="flex gap-2 mb-4">
          <input
            v-model="newDepName"
            type="text"
            placeholder="输入 NPM 包名，如 lodash、react 等"
            class="flex-1 px-4 py-2.5 bg-bg-tertiary border border-border rounded-lg text-text placeholder-text-secondary/50 focus:outline-none focus:border-accent transition-colors text-sm"
            @keyup.enter="addDependency"
          />
          <button
            @click="addDependency"
            :disabled="addingDep || !newDepName.trim()"
            class="flex items-center gap-1.5 px-4 py-2.5 bg-accent text-white text-sm rounded-md hover:bg-accent-hover transition-colors disabled:opacity-50"
          >
            <Plus class="w-4 h-4" />
            {{ addingDep ? '添加中...' : '添加' }}
          </button>
        </div>

        <div v-if="dependencies?.dependencies?.length > 0" class="space-y-2 max-h-64 overflow-y-auto">
          <div
            v-for="dep in dependencies.dependencies"
            :key="dep.id"
            class="flex items-center justify-between p-3 bg-bg-tertiary rounded-lg border border-border"
          >
            <div class="flex items-center gap-2">
              <Package class="w-4 h-4 text-text-secondary" />
              <span class="font-mono text-text">{{ dep.name }}</span>
              <span v-if="dep.versionConstraint" class="text-accent text-sm">{{ dep.versionConstraint }}</span>
            </div>
            <button
              @click="removeDependency(dep.id)"
              class="p-1.5 text-text-secondary hover:text-red-400 hover:bg-red-500/10 rounded transition-colors"
            >
              <X class="w-4 h-4" />
            </button>
          </div>
        </div>

        <div v-else class="text-text-secondary text-sm text-center py-6">
          暂无依赖，添加 NPM 包名以开始安全漏洞检测
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import {
  ArrowLeft,
  RefreshCw,
  Tag,
  FileText,
  Search,
  AlertTriangle,
  Plus,
  X,
  Package,
} from 'lucide-vue-next'
import MarkdownIt from 'markdown-it'

definePageMeta({
  layout: 'default',
})

const route = useRoute()
const projectId = route.params.id as string

const { data: project, pending: pendingProject } = useFetch(`/api/projects/${projectId}`)

const selectedYear = ref(new Date().getFullYear())
const selectedDate = ref('')
const noteContent = ref('')
const noteMode = ref<'edit' | 'preview'>('edit')
const savingNote = ref(false)
const syncing = ref(false)
const searchQuery = ref('')
const searchResults = ref<any[]>([])
const searchPerformed = ref(false)

const md = new MarkdownIt({ html: false, linkify: true })

const availableYears = computed(() => {
  const current = new Date().getFullYear()
  return [current, current - 1, current - 2]
})

const { data: calendarData, refresh: refreshCalendar } = useFetch(
  `/api/projects/${projectId}/releases/calendar`,
  { query: { year: selectedYear } },
)

const { data: allReleases } = useFetch(`/api/projects/${projectId}/releases`, {
  query: { limit: 200 },
})

const { data: dependencies, refresh: refreshDependencies } = useFetch(
  `/api/projects/${projectId}/dependencies`,
)

const newDepName = ref('')
const addingDep = ref(false)

const selectedDateReleases = computed(() => {
  if (!selectedDate.value || !calendarData.value) return []
  return calendarData.value[selectedDate.value] || []
})

const renderedNote = computed(() => {
  if (!noteContent.value) return '<p class="text-text-secondary/50">暂无内容</p>'
  return md.render(noteContent.value)
})

function handleDateSelect(date: string) {
  selectedDate.value = date
  loadDateNote()
}

async function loadDateNote() {
  if (!selectedDate.value) return
  try {
    const notes = await $fetch(`/api/projects/${projectId}/notes`)
    const found = (notes as any[]).find((n: any) => n.date === selectedDate.value)
    noteContent.value = found?.content || ''
  } catch {
    noteContent.value = ''
  }
}

async function saveNote() {
  if (!selectedDate.value || !noteContent.value) return
  savingNote.value = true
  try {
    await $fetch(`/api/projects/${projectId}/notes`, {
      method: 'POST',
      body: { date: selectedDate.value, content: noteContent.value },
    })
  } catch (err) {
    console.error('保存失败:', err)
  } finally {
    savingNote.value = false
  }
}

async function triggerSync() {
  syncing.value = true
  try {
    await $fetch(`/api/projects/${projectId}/sync`, { method: 'POST' })
    await refreshCalendar()
  } catch (err) {
    console.error('同步失败:', err)
  } finally {
    syncing.value = false
  }
}

async function searchNotes() {
  if (!searchQuery.value.trim()) return
  try {
    searchResults.value = await $fetch(`/api/projects/${projectId}/notes/search`, {
      params: { q: searchQuery.value },
    }) as any[]
    searchPerformed.value = true
  } catch {
    searchResults.value = []
    searchPerformed.value = true
  }
}

function versionBadgeClass(type: string) {
  switch (type) {
    case 'major': return 'bg-major/15 text-major'
    case 'minor': return 'bg-minor/15 text-minor'
    case 'patch': return 'bg-patch/15 text-patch'
    case 'prerelease': return 'bg-prerelease/15 text-prerelease'
    default: return 'bg-patch/15 text-patch'
  }
}

function formatSyncTime(date: string) {
  const d = new Date(date)
  const now = new Date()
  const diff = now.getTime() - d.getTime()
  if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前同步`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前同步`
  return `${Math.floor(diff / 86400000)} 天前同步`
}

function severityBadgeClass(severity: string) {
  switch (severity) {
    case 'critical': return 'bg-red-500/25 text-red-400'
    case 'high': return 'bg-orange-500/25 text-orange-400'
    case 'moderate': return 'bg-yellow-500/25 text-yellow-400'
    case 'low': return 'bg-blue-500/25 text-blue-400'
    default: return 'bg-gray-500/25 text-gray-400'
  }
}

async function addDependency() {
  if (!newDepName.value.trim()) return
  addingDep.value = true
  try {
    await $fetch(`/api/projects/${projectId}/dependencies`, {
      method: 'POST',
      body: { name: newDepName.value.trim() },
    })
    newDepName.value = ''
    await refreshDependencies()
    await refreshCalendar()
  } catch (err) {
    console.error('添加依赖失败:', err)
  } finally {
    addingDep.value = false
  }
}

async function removeDependency(depId: string) {
  try {
    await $fetch(`/api/projects/${projectId}/dependencies/${depId}`, {
      method: 'DELETE',
    })
    await refreshDependencies()
    await refreshCalendar()
  } catch (err) {
    console.error('删除依赖失败:', err)
  }
}
</script>
