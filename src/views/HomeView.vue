<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import PdfViewer from '@/components/PdfViewer.vue'
import { analyzeDocument } from '@/services/documentAnalysis'

const file = ref(null)
const input = ref(null)
const prompt = ref('')
const words = ref([])
const selectedIds = ref(new Set())
const highlightColor = ref('#f3cb48')
const highlightOpacity = ref(65)
const exporting = ref(false)
const selectedWords = computed(() => words.value.filter((word) => selectedIds.value.has(word.id)))
const loading = ref(false)
const completed = ref(false)
const error = ref('')
const dragging = ref(false)
let controller, sequence = 0
const status = computed(() => loading.value ? 'Analisando documento' : completed.value ? 'Análise concluída' : 'Pronto para analisar')
function selectFile(selected) {
  if (!selected) return
  if (selected.type !== 'application/pdf' && !selected.name.toLowerCase().endsWith('.pdf')) { error.value = 'Selecione um arquivo PDF.'; return }
  sequence++; controller?.abort(); loading.value = false
  file.value = selected; words.value = []; selectedIds.value = new Set(); completed.value = false; error.value = ''
}
function toggleWord(id) {
  const updated = new Set(selectedIds.value)
  if (updated.has(id)) updated.delete(id)
  else updated.add(id)
  selectedIds.value = updated
}
async function exportRedacted() {
  if (!file.value || !selectedWords.value.length || exporting.value) return
  exporting.value = true
  error.value = ''
  const selectedFile = file.value
  try {
    const { createRedactedPdf } = await import('@/services/redactPdf')
    const result = await createRedactedPdf(selectedFile, [...selectedWords.value])
    const url = URL.createObjectURL(result)
    const link = document.createElement('a')
    link.href = url
    link.download = `${selectedFile.name.replace(/\.pdf$/i, '')}-ocultado.pdf`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  } catch (err) {
    error.value = err.message || 'Não foi possível gerar o PDF com conteúdo ocultado.'
  } finally { exporting.value = false }
}
function onDrop(event) { dragging.value = false; selectFile(event.dataTransfer.files[0]) }
async function submit() {
  if (!file.value || !prompt.value.trim() || loading.value) return
  const current = ++sequence
  controller = new AbortController()
  loading.value = true; error.value = ''; words.value = []; selectedIds.value = new Set(); completed.value = false
  try {
    const result = await analyzeDocument(file.value, prompt.value.trim(), controller.signal)
    if (current === sequence) { words.value = result.words; selectedIds.value = new Set(result.selectedIds); completed.value = true }
  } catch (err) {
    if (current === sequence && err.name !== 'AbortError') error.value = err.message
  } finally { if (current === sequence) loading.value = false }
}
onBeforeUnmount(() => { sequence++; controller?.abort() })
</script>

<template>
  <main class="workspace">
    <div class="workspace-grid">
      <aside class="control-panel"><div class="panel-heading"><div><span class="eyebrow">NOVA ANÁLISE</span><h2>Comece por aqui</h2></div><span class="step-number">01</span></div>
        <form @submit.prevent="submit"><label class="field-label" for="file">Documento <span>PDF</span></label><input id="file" ref="input" class="sr-only" type="file" accept="application/pdf,.pdf" @change="selectFile($event.target.files[0]); $event.target.value = ''" />
          <div class="upload" :class="{ dragging, selected: file }" @dragover.prevent="dragging = true" @dragleave.prevent="dragging = false" @drop.prevent="onDrop"><i :class="file ? 'ri-file-pdf-2-line' : 'ri-upload-cloud-2-line'"></i><template v-if="file"><strong>{{ file.name }}</strong><small>{{ (file.size / 1024 / 1024).toFixed(2) }} MB</small><button type="button" class="text-button" @click="input.click()">Trocar arquivo</button></template><template v-else><strong>Selecione seu documento</strong><small>ou arraste o arquivo até aqui</small><button type="button" class="text-button" @click="input.click()">Escolher PDF <i class="ri-arrow-right-line"></i></button></template></div>
          <label class="field-label prompt-label" for="prompt">O que deseja encontrar?</label><textarea id="prompt" v-model="prompt" rows="5" placeholder="Ex.: Identifique os trechos sobre tratamento de dados pessoais."></textarea><p class="field-help">Descreva o assunto ou os trechos que deseja localizar.</p>
          <button class="submit" type="submit" :disabled="!file || !prompt.trim() || loading"><span>{{ loading ? 'Analisando...' : 'Analisar documento' }}</span><i :class="loading ? 'ri-loader-4-line spin' : 'ri-arrow-right-up-line'"></i></button>
        </form>
        <div v-if="completed" class="mark-controls">
          <h3>Personalizar marcações</h3>
          <p>Clique nas palavras do documento para marcar ou desmarcar.</p>
          <label for="mark-color">Cor da marcação <input id="mark-color" v-model="highlightColor" type="color" /></label>
          <label for="mark-opacity">Opacidade <span>{{ highlightOpacity }}%</span></label>
          <input id="mark-opacity" v-model.number="highlightOpacity" type="range" min="10" max="100" />
          <button type="button" class="submit redact-button" :disabled="!selectedWords.length || exporting" @click="exportRedacted"><span>{{ exporting ? 'Gerando PDF...' : 'Ocultar e baixar PDF' }}</span><i class="ri-download-2-line"></i></button>
          <p>A cópia é criada com as áreas marcadas cobertas em preto. Revise todas as páginas antes de compartilhá-la.</p>
        </div>
        <div class="analysis-status" aria-live="polite"><span class="status-dot" :class="{ active: loading, done: completed }"></span><div><strong>{{ status }}</strong><p v-if="loading">Isso pode levar alguns instantes.</p><p v-else-if="completed">{{ selectedWords.length }} palavra(s) marcada(s).</p><p v-else>Adicione um PDF e descreva sua busca.</p></div></div>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
      </aside>
      <PdfViewer :file="file" :words="words" :selected-ids="selectedIds" :highlight-color="highlightColor" :highlight-opacity="highlightOpacity" @toggle-word="toggleWord" @error="error = $event" />
    </div>
    <p class="footnote"><i class="ri-information-line"></i> As marcações auxiliam a revisão e não alteram o arquivo original.</p>
  </main>
</template>
