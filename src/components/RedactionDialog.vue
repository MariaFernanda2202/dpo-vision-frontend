<script setup>
import { computed, ref } from 'vue'

const props = defineProps({ pageCount: { type: Number, required: true }, words: { type: Array, required: true } })
const emit = defineEmits(['confirm'])
const dialog = ref(null)
const pages = ref([])
const allPages = computed(() => Array.from({ length: props.pageCount }, (_, index) => index + 1))
const markedCount = computed(() => props.words.filter((word) => pages.value.includes(word.pagina)).length)
const omittedCount = computed(() => props.words.length - markedCount.value)
function open() { pages.value = []; dialog.value.showModal() }
function selectAll() { pages.value = [...allPages.value] }
function confirm() { if (!markedCount.value) return; emit('confirm', [...pages.value]); dialog.value.close() }
defineExpose({ open })
</script>

<template>
  <Teleport to="body">
    <dialog ref="dialog" class="redaction-dialog" aria-labelledby="redaction-title" aria-describedby="redaction-description">
      <form @submit.prevent="confirm">
        <h2 id="redaction-title">Escolha as páginas</h2>
        <p id="redaction-description">As palavras marcadas serão ocultadas somente nas páginas selecionadas do PDF atual.</p>
        <div class="dialog-actions-top"><button type="button" class="text-button" @click="selectAll">Selecionar todas</button><button type="button" class="text-button" @click="pages = []">Limpar seleção</button></div>
        <fieldset class="page-options"><legend class="sr-only">Páginas para ocultação</legend><label v-for="page in allPages" :key="page"><input v-model="pages" type="checkbox" :value="page" /> Página {{ page }} <small>({{ words.filter(word => word.pagina === page).length }} marcada(s))</small></label></fieldset>
        <p aria-live="polite">{{ markedCount }} palavra(s) serão ocultadas. <strong v-if="omittedCount">{{ omittedCount }} marcação(ões) em outras páginas permanecerão visíveis.</strong></p>
        <div class="dialog-buttons"><button type="button" class="dialog-cancel" @click="dialog.close()">Cancelar</button><button type="submit" class="submit" :disabled="!markedCount">Excluir e baixar PDF</button></div>
      </form>
    </dialog>
  </Teleport>
</template>
