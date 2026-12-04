<script setup>
import { ref } from 'vue'

defineProps({ conversations: { type: Array, required: true }, currentId: { type: String, default: null }, busy: Boolean })
const emit = defineEmits(['open', 'new', 'delete'])
const dialog = ref(null)
function open() { dialog.value.showModal() }
function close() { dialog.value.close() }
function select(id) { emit('open', id); close() }
function create() { emit('new'); close() }
function formatDate(value) { return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(value) }
defineExpose({ open })
</script>

<template>
  <Teleport to="body">
    <dialog ref="dialog" class="history-drawer" aria-labelledby="history-title">
      <div class="history-heading"><div><span class="eyebrow">DPOVISION</span><h2 id="history-title">Conversas anteriores</h2></div><button type="button" class="history-icon" aria-label="Fechar histórico" @click="close"><i class="ri-close-line"></i></button></div>
      <p class="history-description">Suas análises e PDFs ficam salvos neste navegador.</p>
      <button type="button" class="submit history-new" :disabled="busy" @click="create"><span>Nova análise</span><i class="ri-add-line"></i></button>
      <div class="history-list" aria-label="Histórico de análises">
        <p v-if="!conversations.length" class="history-empty">As análises concluídas aparecerão aqui.</p>
        <div v-for="item in conversations" :key="item.id" class="history-item" :class="{ current: item.id === currentId }">
          <button type="button" class="history-entry" :disabled="busy" @click="select(item.id)"><strong>{{ item.query }}</strong><span>{{ item.count }} {{ item.count === 1 ? 'PDF' : 'PDFs' }} · {{ formatDate(item.updatedAt) }}</span></button>
          <button type="button" class="history-delete" :disabled="busy" :aria-label="`Excluir análise: ${item.query}`" @click="$emit('delete', item.id)"><i class="ri-delete-bin-line"></i></button>
        </div>
      </div>
    </dialog>
  </Teleport>
</template>
