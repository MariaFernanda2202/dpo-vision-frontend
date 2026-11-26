<script setup>
import { computed, ref } from 'vue'
import * as pdfjs from 'pdfjs-dist'

const props = defineProps({ documents: { type: Array, required: true }, activeId: { type: Number, required: true } })
const emit = defineEmits(['confirm'])
const dialog = ref(null)
const items = ref([])
const selected = computed(() => items.value.filter((item) => item.selected))
const canSubmit = computed(() => selected.value.length > 0 && selected.value.every((item) => item.count && item.words.some((word) => item.pages.includes(word.pagina))))

async function open() {
  items.value = props.documents.map((doc) => {
    const words = doc.words.filter((word) => doc.selectedIds.has(word.id))
    return { id: doc.id, file: doc.file, name: doc.file.name, words, selected: doc.id === props.activeId && words.length > 0, pages: [], count: 0, error: '', available: doc.completed && words.length > 0 }
  })
  dialog.value.showModal()
  for (const item of items.value) {
    if (!item.available) continue
    let task
    try {
      task = pdfjs.getDocument({ data: await item.file.arrayBuffer() })
      const pdf = await task.promise
      item.count = pdf.numPages
    } catch {
      item.error = 'Não foi possível ler as páginas deste PDF.'
      item.selected = false
    } finally { await task?.destroy() }
  }
}
function selectAllPages(item) { item.pages = Array.from({ length: item.count }, (_, index) => index + 1) }
function markedCount(item) { return item.words.filter((word) => item.pages.includes(word.pagina)).length }
function confirm() {
  if (!canSubmit.value) return
  emit('confirm', selected.value.map((item) => ({ id: item.id, pages: [...item.pages] })))
  dialog.value.close()
}
defineExpose({ open })
</script>

<template>
  <Teleport to="body">
    <dialog ref="dialog" class="redaction-dialog" aria-labelledby="redaction-title" aria-describedby="redaction-description">
      <form @submit.prevent="confirm">
        <h2 id="redaction-title">Escolha os PDFs e as páginas</h2>
        <p id="redaction-description">Selecione os documentos e as páginas onde as palavras marcadas serão ocultadas. Para vários PDFs, o download será um arquivo ZIP.</p>
        <fieldset class="redaction-documents"><legend class="sr-only">PDFs para ocultação</legend>
          <div v-for="item in items" :key="item.id" class="redaction-document">
            <label class="redaction-document-label"><input v-model="item.selected" type="checkbox" :disabled="!item.available || !!item.error" /> <strong>{{ item.name }}</strong></label>
            <p v-if="!item.available">Analise o PDF e marque palavras para selecioná-lo.</p>
            <p v-else-if="item.error" role="alert">{{ item.error }}</p>
            <template v-if="item.selected && !item.error">
              <p v-if="!item.count">Carregando páginas...</p>
              <template v-else>
                <div class="dialog-actions-top"><button type="button" class="text-button" @click="selectAllPages(item)">Selecionar todas as páginas</button><button type="button" class="text-button" @click="item.pages = []">Limpar seleção</button></div>
                <fieldset class="page-options"><legend class="sr-only">Páginas de {{ item.name }}</legend><label v-for="page in item.count" :key="page"><input v-model="item.pages" type="checkbox" :value="page" /> Página {{ page }} <small>({{ item.words.filter(word => word.pagina === page).length }} marcada(s))</small></label></fieldset>
                <p aria-live="polite">{{ markedCount(item) }} palavra(s) serão ocultadas. <strong v-if="item.words.length > markedCount(item)">{{ item.words.length - markedCount(item) }} marcação(ões) em outras páginas permanecerão visíveis.</strong></p>
              </template>
            </template>
          </div>
        </fieldset>
        <div class="dialog-buttons"><button type="button" class="dialog-cancel" @click="dialog.close()">Cancelar</button><button type="submit" class="submit" :disabled="!canSubmit">Excluir e baixar</button></div>
      </form>
    </dialog>
  </Teleport>
</template>
