<template>
  <div class="p-8">
    <div class="flex items-center justify-between mb-8">
      <div>
        <h1 class="text-3xl font-bold text-text">仪表盘</h1>
        <p class="text-text-secondary mt-1">管理你的软件项目和发布追踪</p>
      </div>
      <button
        @click="showCreateModal = true"
        class="flex items-center gap-2 px-5 py-2.5 bg-accent text-white rounded-lg font-medium hover:bg-accent-hover transition-colors"
      >
        <Plus class="w-5 h-5" />
        添加项目
      </button>
    </div>

    <div v-if="pending" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <div v-for="i in 3" :key="i" class="bg-bg-secondary border border-border rounded-xl p-6 animate-pulse">
        <div class="h-5 bg-bg-tertiary rounded w-2/3 mb-4" />
        <div class="h-4 bg-bg-tertiary rounded w-1/2 mb-3" />
        <div class="flex gap-3">
          <div class="h-6 bg-bg-tertiary rounded-full w-16" />
          <div class="h-6 bg-bg-tertiary rounded-full w-16" />
          <div class="h-6 bg-bg-tertiary rounded-full w-16" />
        </div>
      </div>
    </div>

    <div v-else-if="projects && projects.length > 0" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <NuxtLink
        v-for="project in projects"
        :key="project.id"
        :to="`/project/${project.id}`"
        class="group bg-bg-secondary border border-border rounded-xl p-6 hover:border-accent/50 transition-all hover:scale-[1.02] hover:shadow-lg hover:shadow-accent/10"
      >
        <div class="flex items-start justify-between mb-4">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 bg-bg-tertiary rounded-lg flex items-center justify-center group-hover:bg-accent/20 transition-colors">
              <FolderGit2 class="w-5 h-5 text-accent" />
            </div>
            <div>
              <h3 class="font-semibold text-text group-hover:text-accent transition-colors">
                {{ project.repoName }}
              </h3>
              <p class="text-sm text-text-secondary font-mono">{{ project.repoOwner }}</p>
            </div>
          </div>
          <button
            @click.prevent="deleteProject(project.id)"
            class="p-1.5 text-text-secondary hover:text-major transition-colors opacity-0 group-hover:opacity-100"
            title="删除项目"
          >
            <Trash2 class="w-4 h-4" />
          </button>
        </div>

        <div v-if="project.stats" class="flex flex-wrap gap-2 mb-4">
          <span v-if="project.stats.major > 0" class="inline-flex items-center gap-1 px-2 py-0.5 bg-major/15 text-major rounded-full text-xs font-mono">
            <span class="w-1.5 h-1.5 rounded-full bg-major" /> {{ project.stats.major }} Major
          </span>
          <span v-if="project.stats.minor > 0" class="inline-flex items-center gap-1 px-2 py-0.5 bg-minor/15 text-minor rounded-full text-xs font-mono">
            <span class="w-1.5 h-1.5 rounded-full bg-minor" /> {{ project.stats.minor }} Minor
          </span>
          <span v-if="project.stats.patch > 0" class="inline-flex items-center gap-1 px-2 py-0.5 bg-patch/15 text-patch rounded-full text-xs font-mono">
            <span class="w-1.5 h-1.5 rounded-full bg-patch" /> {{ project.stats.patch }} Patch
          </span>
          <span v-if="project.stats.prerelease > 0" class="inline-flex items-center gap-1 px-2 py-0.5 bg-prerelease/15 text-prerelease rounded-full text-xs font-mono">
            <span class="w-1.5 h-1.5 rounded-full bg-prerelease" /> {{ project.stats.prerelease }} Pre
          </span>
        </div>

        <div class="flex items-center justify-between text-sm text-text-secondary">
          <span v-if="project.stats?.latestTag" class="font-mono text-accent">
            {{ project.stats.latestTag }}
          </span>
          <span v-else>暂无 Release</span>
          <span v-if="project.lastSyncAt">
            {{ formatSyncTime(project.lastSyncAt) }}
          </span>
        </div>
      </NuxtLink>
    </div>

    <div v-else class="text-center py-20">
      <FolderGit2 class="w-16 h-16 text-text-secondary mx-auto mb-4" />
      <h3 class="text-xl font-semibold text-text mb-2">还没有项目</h3>
      <p class="text-text-secondary mb-6">添加一个 GitHub 仓库来开始追踪发布</p>
      <button
        @click="showCreateModal = true"
        class="inline-flex items-center gap-2 px-5 py-2.5 bg-accent text-white rounded-lg font-medium hover:bg-accent-hover transition-colors"
      >
        <Plus class="w-5 h-5" />
        添加第一个项目
      </button>
    </div>

    <Teleport to="body">
      <div
        v-if="showCreateModal"
        class="fixed inset-0 bg-black/60 flex items-center justify-center z-50"
        @click.self="showCreateModal = false"
      >
        <div class="bg-bg-secondary border border-border rounded-2xl p-8 w-full max-w-md shadow-2xl">
          <h2 class="text-2xl font-bold text-text mb-2">添加项目</h2>
          <p class="text-text-secondary mb-6">输入 GitHub 仓库地址来开始追踪</p>

          <div class="mb-4">
            <label class="block text-sm font-medium text-text-secondary mb-2">仓库地址</label>
            <div class="relative">
              <Github class="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-text-secondary" />
              <input
                v-model="repoInput"
                type="text"
                placeholder="owner/repo"
                class="w-full pl-10 pr-4 py-3 bg-bg-tertiary border border-border rounded-lg text-text placeholder-text-secondary/50 focus:outline-none focus:border-accent transition-colors font-mono"
                @keyup.enter="createProject"
              />
            </div>
          </div>

          <div v-if="createError" class="mb-4 px-4 py-3 bg-major/10 border border-major/30 rounded-lg text-major text-sm">
            {{ createError }}
          </div>

          <div class="flex gap-3">
            <button
              @click="showCreateModal = false"
              class="flex-1 px-4 py-3 border border-border text-text-secondary rounded-lg hover:bg-bg-tertiary transition-colors"
            >
              取消
            </button>
            <button
              @click="createProject"
              :disabled="creating || !repoInput.trim()"
              class="flex-1 px-4 py-3 bg-accent text-white rounded-lg font-medium hover:bg-accent-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {{ creating ? '创建中...' : '创建项目' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { Plus, FolderGit2, Trash2, Github } from 'lucide-vue-next'

definePageMeta({
  layout: 'default',
})

const { data: projects, pending, refresh } = useFetch('/api/projects')
const showCreateModal = ref(false)
const repoInput = ref('')
const creating = ref(false)
const createError = ref('')

async function createProject() {
  const input = repoInput.value.trim()
  if (!input) return

  creating.value = true
  createError.value = ''

  try {
    await $fetch('/api/projects', {
      method: 'POST',
      body: { fullName: input },
    })
    showCreateModal.value = false
    repoInput.value = ''
    await refresh()
  } catch (err: any) {
    createError.value = err.data?.message || '创建失败'
  } finally {
    creating.value = false
  }
}

async function deleteProject(id: string) {
  if (!confirm('确定要删除此项目？所有关联数据将被清除。')) return
  try {
    await $fetch(`/api/projects/${id}`, { method: 'DELETE' })
    await refresh()
  } catch (err) {
    console.error('删除失败:', err)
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
</script>
