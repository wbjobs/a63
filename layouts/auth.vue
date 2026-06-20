<template>
  <div>
    <slot />
  </div>
</template>

<script setup lang="ts">
const { data: session } = useFetch('/api/auth/session')
watchEffect(() => {
  if (session.value?.user) {
    navigateTo('/dashboard')
  }
})
</script>
