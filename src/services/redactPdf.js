import * as pdfjs from 'pdfjs-dist'
import { PDFDocument } from 'pdf-lib'

// A new PDF is built exclusively from rasterized pages. Original text, images,
// annotations and metadata are never copied into the exported document.
export async function createRedactedPdf(file, words) {
  if (!words.length) throw new Error('Marque pelo menos uma palavra para ocultar.')
  const task = pdfjs.getDocument({ data: await file.arrayBuffer() })
  const source = await task.promise
  try {
    const output = await PDFDocument.create()
    for (const word of words) {
      const { x, y, largura, altura } = word.coordenadas || {}
      if (!Number.isInteger(word.pagina) || word.pagina < 1 || word.pagina > source.numPages ||
          ![x, y, largura, altura, word.pagina_largura, word.pagina_altura].every(Number.isFinite) ||
          x < 0 || y < 0 || largura <= 0 || altura <= 0 || word.pagina_largura <= 0 || word.pagina_altura <= 0 ||
          x + largura > word.pagina_largura || y + altura > word.pagina_altura) {
        throw new Error('Uma marcação possui coordenadas inválidas. Analise o documento novamente.')
      }
    }
    for (let number = 1; number <= source.numPages; number++) {
      const page = await source.getPage(number)
      const size = page.getViewport({ scale: 1 })
      const viewport = page.getViewport({ scale: 300 / 72 })
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(viewport.width)
      canvas.height = Math.ceil(viewport.height)
      const context = canvas.getContext('2d', { alpha: false })
      if (!context) throw new Error('Não foi possível preparar a página para ocultação.')
      await page.render({ canvasContext: context, viewport }).promise
      context.fillStyle = '#000000'
      for (const word of words.filter((item) => item.pagina === number)) {
        const c = word.coordenadas
        const x = c.x / word.pagina_largura * canvas.width
        const y = c.y / word.pagina_altura * canvas.height
        const width = c.largura / word.pagina_largura * canvas.width
        const height = c.altura / word.pagina_altura * canvas.height
        context.fillRect(Math.floor(x) - 2, Math.floor(y) - 2, Math.ceil(width) + 4, Math.ceil(height) + 4)
      }
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
      if (!blob) throw new Error('Não foi possível preparar a página para ocultação.')
      const image = await output.embedPng(await blob.arrayBuffer())
      const outputPage = output.addPage([size.width, size.height])
      outputPage.drawImage(image, { x: 0, y: 0, width: size.width, height: size.height })
      canvas.width = 0
      canvas.height = 0
      page.cleanup()
    }
    return new Blob([await output.save()], { type: 'application/pdf' })
  } finally {
    await task.destroy()
  }
}
