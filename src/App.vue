<script setup>
import { RouterView } from 'vue-router'
import { ref, watch } from 'vue'
import AppHeader from './views/AppHeader.vue'

const currentView = ref(null)
let savedTheme
try { savedTheme = localStorage.getItem('dpo-theme') } catch { /* Storage can be unavailable. */ }
const theme = ref(savedTheme === 'dark' || savedTheme === 'light' ? savedTheme :
  (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'))
watch(theme, (value) => {
  document.documentElement.dataset.theme = value
  try { localStorage.setItem('dpo-theme', value) } catch { /* The current session still works. */ }
}, { immediate: true })
</script>

<template>
  <AppHeader :theme="theme" :history-ready="!!currentView" @open-history="currentView?.openHistory()" @toggle-theme="theme = theme === 'dark' ? 'light' : 'dark'" />
  <RouterView v-slot="{ Component }"><component :is="Component" ref="currentView" /></RouterView>
</template>
