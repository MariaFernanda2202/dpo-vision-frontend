<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import PdfViewer from '@/components/PdfViewer.vue'
import RedactionDialog from '@/components/RedactionDialog.vue'
import ConversationDrawer from '@/components/ConversationDrawer.vue'
import { analyzeDocument } from '@/services/documentAnalysis'
import { listConversations, getConversation, saveConversation, deleteConversation } from '@/services/conversationHistory'

const documents = ref([])
const activeIndex = ref(0)
const active = computed(() => documents.value[activeIndex.value] || null)
const input = ref(null)
const prompt = ref('')
const loading = ref(false)
const exporting = ref(false)
const error = ref('')
const dragging = ref(false)
const redactionDialog = ref(null)
const historyDrawer = ref(null)
function openHistory() { historyDrawer.value?.open() }
defineExpose({ openHistory })
const conversations = ref([])
const currentConversationId = ref(null)
const currentQuery = ref('')
const historyError = ref('')
const selectedWords = computed(() => active.value?.words.filter((word) => active.value.selectedIds.has(word.id)) || [])
const hasMarkedDocuments = computed(() => documents.value.some((doc) => doc.completed && doc.words.some((word) => doc.selectedIds.has(word.id))))
let controller, nextId = 0
let saveTimer, saveQueue = Promise.resolve()

async function refreshHistory() {
  try { conversations.value = await listConversations() }
  catch { historyError.value = 'Não foi possível acessar o histórico neste navegador.' }
}
function snapshot() {
  return { id: currentConversationId.value, query: currentQuery.value, updatedAt: Date.now(), activeIndex: activeIndex.value,
    documents: documents.value.map((doc) => ({ id: doc.id, file: doc.file, fileName: doc.file.name,
      words: doc.words.map((word) => ({ ...word, coordenadas: { ...word.coordenadas } })),
      selectedIds: [...doc.selectedIds], color: doc.color, opacity: doc.opacity, completed: doc.completed, error: doc.error })) }
}
function saveCurrent() {
  clearTimeout(saveTimer)
  saveTimer = null
  if (!currentConversationId.value) return saveQueue
  const record = snapshot()
  saveQueue = saveQueue.then(async () => {
    try { await saveConversation(record); historyError.value = ''; await refreshHistory() }
    catch { historyError.value = 'Não foi possível salvar o histórico. Verifique o espaço disponível no navegador.' }
  })
  return saveQueue
}
function scheduleSave() {
  if (!currentConversationId.value || loading.value) return
  clearTimeout(saveTimer)
  saveTimer = setTimeout(saveCurrent, 400)
}
async function flushSave() {
  if (saveTimer) await saveCurrent()
  else await saveQueue
}
async function openConversation(id) {
  await flushSave()
  try {
    const record = await getConversation(id)
    if (!record) { await refreshHistory(); return }
    documents.value = record.documents.map((doc) => ({ ...doc,
      file: doc.file instanceof File ? doc.file : new File([doc.file], doc.fileName, { type: 'application/pdf' }),
      selectedIds: new Set(doc.selectedIds), loading: false, pageCount: 0 }))
    nextId = Math.max(0, ...documents.value.map((doc) => doc.id))
    activeIndex.value = Math.min(record.activeIndex || 0, Math.max(documents.value.length - 1, 0))
    currentConversationId.value = record.id; currentQuery.value = record.query; prompt.value = record.query
    error.value = ''; historyError.value = ''
  } catch { historyError.value = 'Não foi possível abrir a análise salva.' }
}
async function newConversation() {
  await flushSave()
  documents.value = []; activeIndex.value = 0; prompt.value = ''; currentConversationId.value = null
  currentQuery.value = ''; error.value = ''
}
async function removeConversation(id) {
  if (!window.confirm('Excluir esta análise do histórico deste navegador?')) return
  await flushSave()
  try {
    await deleteConversation(id)
    if (currentConversationId.value === id) { currentConversationId.value = null; currentQuery.value = '' }
    await refreshHistory()
  } catch { historyError.value = 'Não foi possível excluir a análise do histórico.' }
}
onMounted(refreshHistory)

function addFiles(files) {
  if (loading.value || exporting.value) return
  const list = Array.from(files)
  const valid = list.filter((file) => file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'))
  error.value = valid.length !== list.length ? 'Somente arquivos PDF podem ser adicionados.' : ''
  if (!valid.length) return
  const first = documents.value.length
  documents.value.push(...valid.map((file) => ({ id: ++nextId, file, words: [], selectedIds: new Set(), color: '#f3cb48', opacity: 65, completed: false, loading: false, error: '', pageCount: 0 })))
  activeIndex.value = first
  scheduleSave()
}
function onDrop(event) { dragging.value = false; addFiles(event.dataTransfer.files) }
function removeActiveFile() {
  if (!active.value || loading.value || exporting.value) return
  documents.value.splice(activeIndex.value, 1)
  activeIndex.value = Math.max(0, Math.min(activeIndex.value, documents.value.length - 1))
  error.value = ''
  scheduleSave()
}
function toggleWord(id) {
  if (!active.value) return
  const updated = new Set(active.value.selectedIds)
  if (updated.has(id)) updated.delete(id)
  else updated.add(id)
  active.value.selectedIds = updated
  scheduleSave()
}
function downloadPdf(blob, name) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url; link.download = name; link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}
async function exportPdf(mode) {
  const doc = active.value
  if (!doc || exporting.value) return
  const selected = doc.words.filter((word) => doc.selectedIds.has(word.id))
  if (!selected.length) { error.value = 'Não há palavras marcadas nas páginas selecionadas.'; return }
  exporting.value = mode; error.value = ''
  try {
    const result = await (await import('@/services/highlightPdf')).createHighlightedPdf(doc.file, selected, doc.color, doc.opacity)
    downloadPdf(result, `${doc.file.name.replace(/\.pdf$/i, '')}-marcado.pdf`)
  } catch (err) { error.value = err.message || 'Não foi possível gerar o PDF.' }
  finally { exporting.value = false }
}
async function exportRedacted(selections) {
  if (exporting.value || !selections.length) return
  exporting.value = 'redacted'; error.value = ''
  try {
    const { createRedactedPdf } = await import('@/services/redactPdf')
    const results = []
    for (const selection of selections) {
      const doc = documents.value.find((item) => item.id === selection.id)
      if (!doc) throw new Error('Um dos PDFs selecionados não está disponível.')
      const words = doc.words.filter((word) => doc.selectedIds.has(word.id) && selection.pages.includes(word.pagina))
      if (!words.length) throw new Error(`Não há palavras marcadas nas páginas escolhidas de ${doc.file.name}.`)
      results.push({ name: `${doc.file.name.replace(/\.pdf$/i, '')}-ocultado.pdf`, blob: await createRedactedPdf(doc.file, words) })
    }
    if (results.length === 1) downloadPdf(results[0].blob, results[0].name)
    else {
      const { default: JSZip } = await import('jszip')
      const zip = new JSZip()
      for (const [index, result] of results.entries()) zip.file(`${index + 1}-${result.name}`, result.blob)
      downloadPdf(await zip.generateAsync({ type: 'blob' }), 'pdfs-ocultados.zip')
    }
  } catch (err) { error.value = err.message || 'Não foi possível gerar os PDFs com informações ocultadas.' }
  finally { exporting.value = false }
}
async function submit() {
  if (!documents.value.length || !prompt.value.trim() || loading.value) return
  await flushSave()
  loading.value = true; error.value = ''; controller = new AbortController()
  const query = prompt.value.trim()
  for (const doc of documents.value) { doc.error = ''; doc.words = []; doc.selectedIds = new Set(); doc.completed = false }
  try {
    for (const doc of documents.value) {
      if (controller.signal.aborted) break
      doc.loading = true
      try {
        const result = await analyzeDocument(doc.file, query, controller.signal)
        doc.words = result.words; doc.selectedIds = new Set(result.selectedIds); doc.completed = true
      } catch (err) {
        if (err.name === 'AbortError') break
        doc.error = err.message || 'Não foi possível analisar o documento.'
      } finally { doc.loading = false }
    }
  } finally {
    loading.value = false
    if (documents.value.some((doc) => doc.completed)) {
      currentConversationId.value = crypto.randomUUID(); currentQuery.value = query
      await saveCurrent()
    }
  }
}
onBeforeUnmount(() => { controller?.abort(); if (saveTimer) saveCurrent() })
</script>

<template>
  <main class="workspace">
    <p v-if="historyError" class="error history-error" role="alert">{{ historyError }}</p>
    <div class="workspace-grid">
      <aside class="control-panel"><div class="panel-heading"><div><span class="eyebrow">NOVA ANÁLISE</span><h2>Comece por aqui</h2></div><span class="step-number">01</span></div>
        <form @submit.prevent="submit"><label class="field-label" for="file">Documentos <span>PDF</span></label><input id="file" ref="input" class="sr-only" type="file" accept="application/pdf,.pdf" multiple :disabled="loading || !!exporting" @change="addFiles($event.target.files); $event.target.value = ''" />
          <div class="upload" :class="{ dragging, selected: active }" @dragover.prevent="dragging = true" @dragleave.prevent="dragging = false" @drop.prevent="onDrop"><i :class="active ? 'ri-file-pdf-2-line' : 'ri-upload-cloud-2-line'"></i><template v-if="active"><strong>{{ documents.length }} {{ documents.length === 1 ? 'documento adicionado' : 'documentos adicionados' }}</strong><small>{{ active.file.name }}</small><div class="file-actions"><button type="button" class="text-button" :disabled="loading || !!exporting" @click="input.click()">Adicionar PDFs</button><button type="button" class="text-button remove-document" :disabled="loading || !!exporting" :aria-label="`Remover ${active.file.name}`" @click="removeActiveFile"><i class="ri-delete-bin-line" aria-hidden="true"></i> Remover PDF</button></div></template><template v-else><strong>Selecione seus documentos</strong><small>ou arraste os arquivos até aqui</small><button type="button" class="text-button" @click="input.click()">Escolher PDFs <i class="ri-arrow-right-line"></i></button></template></div>
          <label class="field-label prompt-label" for="prompt">O que deseja encontrar?</label><textarea id="prompt" v-model="prompt" rows="5" placeholder="Ex.: Identifique os trechos sobre tratamento de dados pessoais."></textarea><p class="field-help">A mesma busca será aplicada a todos os PDFs adicionados.</p>
          <button class="submit" type="submit" :disabled="!active || !prompt.trim() || loading || !!exporting"><span>{{ loading ? 'Analisando...' : 'Analisar documentos' }}</span><i :class="loading ? 'ri-loader-4-line spin' : 'ri-arrow-right-up-line'"></i></button>
        </form>
        <div v-if="active?.completed" class="mark-controls">
          <h3>Personalizar marcações</h3><p>Clique nas palavras do documento para marcar ou desmarcar.</p>
          <label for="mark-color">Cor da marcação <input id="mark-color" v-model="active.color" type="color" @input="scheduleSave" /></label>
          <label for="mark-opacity">Opacidade <span>{{ active.opacity }}%</span></label><input id="mark-opacity" v-model.number="active.opacity" type="range" min="10" max="100" @input="scheduleSave" />
          <button type="button" class="submit" :disabled="!selectedWords.length || !!exporting" @click="exportPdf('highlighted')"><span>{{ exporting === 'highlighted' ? 'Gerando PDF...' : 'Baixar PDF marcado' }}</span><i class="ri-download-2-line"></i></button><p>O PDF marcado mantém o texto original e usa a cor e opacidade escolhidas.</p>
          <button type="button" class="submit redact-button" :disabled="!hasMarkedDocuments || !!exporting || loading" @click="redactionDialog.open()"><span>{{ exporting === 'redacted' ? 'Gerando PDF...' : 'Excluir informações e baixar' }}</span><i class="ri-shield-check-line"></i></button><p>A exclusão é aplicada às palavras marcadas nos PDFs e páginas escolhidos. Revise os arquivos antes de compartilhá-los.</p>
        </div>
        <div class="analysis-status" aria-live="polite"><span class="status-dot" :class="{ active: active?.loading, done: active?.completed }"></span><div><strong>{{ active?.loading ? 'Analisando documento' : active?.completed ? 'Análise concluída' : 'Pronto para analisar' }}</strong><p v-if="active?.loading">Isso pode levar alguns instantes.</p><p v-else-if="active?.completed">{{ selectedWords.length }} palavra(s) marcada(s).</p><p v-else>Adicione PDFs e descreva sua busca.</p></div></div>
        <p v-if="error || active?.error" class="error" role="alert">{{ error || active.error }}</p>
      </aside>
      <div>
        <nav v-if="documents.length > 1" class="document-navigation" aria-label="Navegar entre PDFs"><button type="button" :disabled="activeIndex === 0 || !!exporting" aria-label="PDF anterior" @click="activeIndex--"><i class="ri-arrow-left-s-line"></i></button><span>PDF {{ activeIndex + 1 }} de {{ documents.length }}</span><button type="button" :disabled="activeIndex === documents.length - 1 || !!exporting" aria-label="Próximo PDF" @click="activeIndex++"><i class="ri-arrow-right-s-line"></i></button></nav>
        <PdfViewer v-if="active" :key="active.id" :file="active.file" :words="active.words" :selected-ids="active.selectedIds" :highlight-color="active.color" :highlight-opacity="active.opacity" @page-count="active.pageCount = $event" @toggle-word="toggleWord" @error="active.error = $event" />
        <PdfViewer v-else />
      </div>
    </div>
    <p class="footnote"><i class="ri-information-line"></i> As marcações auxiliam a revisão e não alteram o arquivo original.</p>
    <RedactionDialog v-if="active" ref="redactionDialog" :documents="documents" :active-id="active.id" @confirm="exportRedacted" />
    <ConversationDrawer ref="historyDrawer" :conversations="conversations" :current-id="currentConversationId" :busy="loading || !!exporting" @open="openConversation" @new="newConversation" @delete="removeConversation" />
  </main>
</template>
