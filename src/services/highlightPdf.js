import * as pdfjs from 'pdfjs-dist'
import { PDFDocument, rgb } from 'pdf-lib'

export async function createHighlightedPdf(file, words, color, opacity) {
  const data = await file.arrayBuffer()
  const output = await PDFDocument.load(data.slice(0))
  const task = pdfjs.getDocument({ data })
  const source = await task.promise
  try {
    const hex = /^#[\da-f]{6}$/i.test(color) ? color.slice(1) : 'f3cb48'
    const fill = rgb(...[0, 2, 4].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255))
    const alpha = Math.max(0, Math.min(1, Number(opacity) / 100))
    if (!Number.isFinite(alpha)) throw new Error('Opacidade inválida.')
    for (const word of words) {
      const { x, y, largura, altura } = word.coordenadas || {}
      if (!Number.isInteger(word.pagina) || word.pagina < 1 || word.pagina > source.numPages ||
        ![x, y, largura, altura, word.pagina_largura, word.pagina_altura].every(Number.isFinite) ||
        x < 0 || y < 0 || largura <= 0 || altura <= 0 || word.pagina_largura <= 0 || word.pagina_altura <= 0 ||
        x + largura > word.pagina_largura || y + altura > word.pagina_altura) {
        throw new Error('Uma marcação possui coordenadas inválidas. Analise o documento novamente.')
      }
      const page = await source.getPage(word.pagina)
      const viewport = page.getViewport({ scale: 1 })
      const left = x / word.pagina_largura * viewport.width
      const top = y / word.pagina_altura * viewport.height
      const right = (x + largura) / word.pagina_largura * viewport.width
      const bottom = (y + altura) / word.pagina_altura * viewport.height
      const points = [viewport.convertToPdfPoint(left, top), viewport.convertToPdfPoint(right, bottom)]
      const x1 = Math.min(points[0][0], points[1][0])
      const y1 = Math.min(points[0][1], points[1][1])
      output.getPage(word.pagina - 1).drawRectangle({ x: x1, y: y1,
        width: Math.abs(points[0][0] - points[1][0]), height: Math.abs(points[0][1] - points[1][1]),
        color: fill, opacity: alpha, borderWidth: 0 })
    }
    return new Blob([await output.save()], { type: 'application/pdf' })
  } finally {
    await task.destroy()
  }
}
