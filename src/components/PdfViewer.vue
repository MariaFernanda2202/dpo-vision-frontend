<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
const props = defineProps({ file: { type: File, default: null }, words: { type: Array, default: () => [] }, selectedIds: { type: Set, default: () => new Set() }, highlightColor: { type: String, default: '#f3cb48' }, highlightOpacity: { type: Number, default: 65 } })
const emit = defineEmits(['error', 'toggle-word', 'page-count'])
const canvas = ref(null)
const pageNumber = ref(1)
const pageCount = ref(0)
const dimensions = ref({ width: 1, height: 1 })
const rendering = ref(false)
let documentTask, pdf, renderTask, version = 0
const pageWords = computed(() => props.words.filter((word) => word.pagina === pageNumber.value && word.coordenadas && word.pagina_largura > 0 && word.pagina_altura > 0))

function styleFor(word) {
  const c = word.coordenadas
  return { left: `${c.x / word.pagina_largura * 100}%`, top: `${c.y / word.pagina_altura * 100}%`, width: `${c.largura / word.pagina_largura * 100}%`, height: `${c.altura / word.pagina_altura * 100}%`, '--mark-color': props.highlightColor, '--mark-opacity': props.highlightOpacity / 100 }
}
async function renderPage() {
  if (!pdf) return
  const current = version
  renderTask?.cancel()
  rendering.value = true
  try {
    const page = await pdf.getPage(pageNumber.value)
    if (current !== version) return
    const viewport = page.getViewport({ scale: 1.5 })
    dimensions.value = { width: viewport.width, height: viewport.height }
    await nextTick()
    if (current !== version || !canvas.value) return
    const target = canvas.value
    target.width = Math.ceil(viewport.width)
    target.height = Math.ceil(viewport.height)
    renderTask = page.render({ canvasContext: target.getContext('2d'), viewport })
    await renderTask.promise
    page.cleanup()
  } catch (error) {
    if (error.name !== 'RenderingCancelledException' && current === version) emit('error', 'Não foi possível exibir esta página do PDF.')
  } finally {
    if (current === version) rendering.value = false
  }
}
watch(() => props.file, async (file) => {
  const current = ++version
  renderTask?.cancel()
  await documentTask?.destroy()
  documentTask = null
  pdf = null
  pageCount.value = 0
  pageNumber.value = 1
  if (!file || current !== version) return
  rendering.value = true
  try {
    const data = await file.arrayBuffer()
    if (current !== version) return
    documentTask = pdfjs.getDocument({ data })
    const loaded = await documentTask.promise
    if (current !== version) return
    pdf = loaded
    pageCount.value = pdf.numPages
    emit('page-count', pdf.numPages)
    await renderPage()
  } catch (error) {
    if (current === version) { rendering.value = false; emit('error', 'Não foi possível abrir o PDF. Verifique se o arquivo é válido e não está protegido por senha.') }
  }
}, { immediate: true })
watch(pageNumber, renderPage)
onBeforeUnmount(() => { version++; renderTask?.cancel(); documentTask?.destroy() })
</script>

<template>
  <section class="viewer" aria-label="Visualização do documento">
    <div class="viewer-top"><div><span class="eyebrow">DOCUMENTO</span><h2>{{ file ? file.name : 'Visualização do PDF' }}</h2></div><span v-if="pageCount" class="page-count">{{ pageCount }} {{ pageCount === 1 ? 'página' : 'páginas' }}</span></div>
    <div v-if="!file" class="empty-view"><div class="empty-icon"><i class="ri-file-search-line"></i></div><h3>Seu documento aparece aqui</h3><p>Adicione um PDF para visualizar as páginas e acompanhar as marcações da análise.</p></div>
    <template v-else>
      <div class="viewer-toolbar"><span><i class="ri-mark-pen-line"></i> {{ pageWords.filter(word => selectedIds.has(word.id)).length }} marcações nesta página</span><div class="pagination"><button type="button" aria-label="Página anterior" :disabled="pageNumber <= 1 || rendering" @click="pageNumber--"><i class="ri-arrow-left-s-line"></i></button><span>{{ pageNumber }} / {{ pageCount || '—' }}</span><button type="button" aria-label="Próxima página" :disabled="pageNumber >= pageCount || rendering" @click="pageNumber++"><i class="ri-arrow-right-s-line"></i></button></div></div>
      <div class="document-stage"><div v-if="pageCount" class="pdf-page" :style="{ aspectRatio: `${dimensions.width} / ${dimensions.height}` }"><canvas ref="canvas"></canvas><button v-for="word in pageWords" :key="word.id" type="button" class="word-target" :class="{ marked: selectedIds.has(word.id) }" :style="styleFor(word)" :title="word.texto" :aria-label="`${selectedIds.has(word.id) ? 'Desmarcar' : 'Marcar'} ${word.texto}`" :aria-pressed="selectedIds.has(word.id)" @click="$emit('toggle-word', word.id)"></button></div><p v-if="rendering" class="rendering">Carregando página...</p></div>
    </template>
  </section>
</template>
