<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import PdfViewer from '@/components/PdfViewer.vue'
import { analyzeDocument } from '@/services/documentAnalysis'

const file = ref(null)
const input = ref(null)
const prompt = ref('')
const words = ref([])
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
  file.value = selected; words.value = []; completed.value = false; error.value = ''
}
function onDrop(event) { dragging.value = false; selectFile(event.dataTransfer.files[0]) }
async function submit() {
  if (!file.value || !prompt.value.trim() || loading.value) return
  const current = ++sequence
  controller = new AbortController()
  loading.value = true; error.value = ''; words.value = []; completed.value = false
  try {
    const result = await analyzeDocument(file.value, prompt.value.trim(), controller.signal)
    if (current === sequence) { words.value = result; completed.value = true }
  } catch (err) {
    if (current === sequence && err.name !== 'AbortError') error.value = err.message
  } finally { if (current === sequence) loading.value = false }
}
onBeforeUnmount(() => { sequence++; controller?.abort() })
</script>

<template>
  <main class="workspace">
    <div class="intro"><div><div class="eyebrow accent">ANÁLISE DE DOCUMENTOS <span> / </span> DPOVISION</div><h1>Encontre o que<br><em>importa no documento.</em></h1><p>Faça uma pergunta e visualize os trechos encontrados diretamente no seu PDF.</p></div><div class="intro-index">01 <span>/</span> ANÁLISE</div></div>
    <div class="workspace-grid">
      <aside class="control-panel"><div class="panel-heading"><div><span class="eyebrow">NOVA ANÁLISE</span><h2>Comece por aqui</h2></div><span class="step-number">01</span></div>
        <form @submit.prevent="submit"><label class="field-label" for="file">Documento <span>PDF</span></label><input id="file" ref="input" class="sr-only" type="file" accept="application/pdf,.pdf" @change="selectFile($event.target.files[0]); $event.target.value = ''" />
          <div class="upload" :class="{ dragging, selected: file }" @dragover.prevent="dragging = true" @dragleave.prevent="dragging = false" @drop.prevent="onDrop"><i :class="file ? 'ri-file-pdf-2-line' : 'ri-upload-cloud-2-line'"></i><template v-if="file"><strong>{{ file.name }}</strong><small>{{ (file.size / 1024 / 1024).toFixed(2) }} MB</small><button type="button" class="text-button" @click="input.click()">Trocar arquivo</button></template><template v-else><strong>Selecione seu documento</strong><small>ou arraste o arquivo até aqui</small><button type="button" class="text-button" @click="input.click()">Escolher PDF <i class="ri-arrow-right-line"></i></button></template></div>
          <label class="field-label prompt-label" for="prompt">O que deseja encontrar?</label><textarea id="prompt" v-model="prompt" rows="5" placeholder="Ex.: Identifique os trechos sobre tratamento de dados pessoais."></textarea><p class="field-help">Descreva o assunto ou os trechos que deseja localizar.</p>
          <button class="submit" type="submit" :disabled="!file || !prompt.trim() || loading"><span>{{ loading ? 'Analisando...' : 'Analisar documento' }}</span><i :class="loading ? 'ri-loader-4-line spin' : 'ri-arrow-right-up-line'"></i></button>
        </form>
        <div class="analysis-status" aria-live="polite"><span class="status-dot" :class="{ active: loading, done: completed }"></span><div><strong>{{ status }}</strong><p v-if="loading">Isso pode levar alguns instantes.</p><p v-else-if="completed">{{ words.length ? `${words.length} palavra(s) destacada(s) no documento.` : 'Nenhum trecho encontrado para esta busca.' }}</p><p v-else>Adicione um PDF e descreva sua busca.</p></div></div>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
      </aside>
      <PdfViewer :file="file" :words="words" @error="error = $event" />
    </div>
    <p class="footnote"><i class="ri-information-line"></i> As marcações auxiliam a revisão e não alteram o arquivo original.</p>
  </main>
</template>
