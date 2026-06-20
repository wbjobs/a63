<template>
  <div class="min-h-screen bg-bg flex">
    <aside class="w-64 bg-bg-secondary border-r border-border flex flex-col shrink-0">
      <div class="p-6 border-b border-border">
        <NuxtLink to="/dashboard" class="flex items-center gap-3 group">
          <div class="w-9 h-9 bg-accent rounded-lg flex items-center justify-center group-hover:bg-accent-hover transition-colors">
            <Activity class="w-5 h-5 text-white" />
          </div>
          <span class="font-semibold text-lg text-text">Release Pulse</span>
        </NuxtLink>
      </div>

      <nav class="flex-1 p-4 space-y-1">
        <NuxtLink
          to="/dashboard"
          class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-text-secondary hover:text-text hover:bg-bg-tertiary transition-all"
          active-class="!text-text !bg-bg-tertiary"
        >
          <LayoutDashboard class="w-5 h-5" />
          <span>仪表盘</span>
        </NuxtLink>
      </nav>

      <div class="p-4 border-t border-border">
        <div v-if="user" class="flex items-center gap-3 px-3 py-2">
          <img :src="user.avatarUrl" :alt="user.username" class="w-8 h-8 rounded-full" />
          <div class="flex-1 min-w-0">
            <p class="text-sm font-medium text-text truncate">{{ user.username }}</p>
          </div>
          <button
            @click="logout"
            class="p-1.5 text-text-secondary hover:text-major transition-colors"
            title="退出登录"
          >
            <LogOut class="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>

    <main class="flex-1 overflow-auto">
      <slot />
    </main>
  </div>
</template>

<script setup lang="ts">
import { Activity, LayoutDashboard, LogOut } from 'lucide-vue-next'

const { data: session } = useFetch('/api/auth/session')
const user = computed(() => session.value?.user)

async function logout() {
  await $fetch('/api/auth/logout', { method: 'POST' })
  navigateTo('/')
}
</script>
