<template>
  <div class="min-h-screen bg-bg flex items-center justify-center relative overflow-hidden">
    <div class="absolute inset-0 opacity-30">
      <div class="absolute top-1/4 left-1/4 w-96 h-96 bg-accent/20 rounded-full blur-3xl animate-pulse" />
      <div class="absolute bottom-1/4 right-1/4 w-80 h-80 bg-minor/15 rounded-full blur-3xl animate-pulse" style="animation-delay: 1s" />
      <div class="absolute top-1/2 right-1/3 w-64 h-64 bg-major/10 rounded-full blur-3xl animate-pulse" style="animation-delay: 2s" />
    </div>

    <div class="relative z-10 text-center max-w-2xl mx-auto px-6">
      <div class="mb-8 flex justify-center">
        <div class="w-20 h-20 bg-accent rounded-2xl flex items-center justify-center shadow-lg shadow-accent/30">
          <Activity class="w-10 h-10 text-white" />
        </div>
      </div>

      <h1 class="text-6xl font-bold text-text mb-4 tracking-tight">
        Release <span class="text-accent">Pulse</span>
      </h1>

      <p class="text-xl text-text-secondary mb-12 leading-relaxed">
        追踪 GitHub 仓库的发布节奏<br />
        用热力图可视化你的版本演进
      </p>

      <div class="flex justify-center gap-6 mb-16">
        <div class="flex items-center gap-2">
          <span class="w-3 h-3 rounded-full bg-major" />
          <span class="text-sm text-text-secondary">Major</span>
        </div>
        <div class="flex items-center gap-2">
          <span class="w-3 h-3 rounded-full bg-minor" />
          <span class="text-sm text-text-secondary">Minor</span>
        </div>
        <div class="flex items-center gap-2">
          <span class="w-3 h-3 rounded-full bg-patch" />
          <span class="text-sm text-text-secondary">Patch</span>
        </div>
        <div class="flex items-center gap-2">
          <span class="w-3 h-3 rounded-full bg-prerelease" />
          <span class="text-sm text-text-secondary">Pre-release</span>
        </div>
      </div>

      <a
        href="/api/auth/github"
        class="inline-flex items-center gap-3 px-8 py-4 bg-text text-bg rounded-xl font-semibold text-lg hover:bg-text/90 transition-all hover:scale-105 hover:shadow-lg hover:shadow-accent/20"
      >
        <Github class="w-6 h-6" />
        使用 GitHub 登录
      </a>

      <p class="mt-6 text-sm text-text-secondary">
        登录即可开始追踪你的软件发布
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Activity, Github } from 'lucide-vue-next'

definePageMeta({
  layout: 'auth',
})
</script>
