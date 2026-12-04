<script setup>
defineProps({ theme: { type: String, required: true }, historyReady: Boolean })
defineEmits(['toggle-theme', 'open-history'])
</script>

<template>
  <header class="header">
    <div class="header-inner">
      <div class="header-brand-group">
        <button type="button" class="menu-toggle" :disabled="!historyReady" aria-label="Abrir conversas anteriores" title="Conversas anteriores" @click="$emit('open-history')"><i class="ri-menu-line" aria-hidden="true"></i></button>
        <a class="brand" href="/"><span class="brand-mark"><i class="ri-shield-check-line"></i></span><span>DPO<span class="brand-light">Vision</span><small>BY DPONET</small></span></a>
      </div>
      <div class="header-actions">
        <span class="header-label"><span></span> INTELIGÊNCIA DOCUMENTAL</span>
        <button class="theme-toggle" type="button" :aria-label="theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'" :title="theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'" @click="$emit('toggle-theme')">
          <i :class="theme === 'dark' ? 'ri-sun-line' : 'ri-moon-line'" aria-hidden="true"></i>
          <span>{{ theme === 'dark' ? 'Tema claro' : 'Tema escuro' }}</span>
        </button>
      </div>
    </div>
  </header>
</template>
