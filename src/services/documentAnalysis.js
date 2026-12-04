export async function analyzeDocument(file, prompt, signal) {
  const body = new FormData()
  body.append('arquivo', file)
  body.append('prompt', prompt)
  let response
  try {
    response = await fetch(`${import.meta.env.VITE_API_URL || '/api'}/tesseract`, {
      method: 'POST', body, signal,
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error('Não foi possível conectar ao servidor. Verifique se o backend está em execução.')
  }
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(typeof result.detail === 'string' ? result.detail : 'Não foi possível analisar o documento.')
  if (!Array.isArray(result.palavras_selecionadas)) throw new Error('A resposta do servidor não contém as marcações esperadas.')
  if (typeof result.dados !== 'string') throw new Error('A resposta do servidor não contém os dados do OCR.')
  const lines = result.dados.trim().split(/\r?\n/)
  const headers = lines.shift().split('\t')
  const columns = Object.fromEntries(headers.map((name, index) => [name, index]))
  const pages = new Map()
  const words = []
  for (const line of lines) {
    const row = line.split('\t')
    const page = Number(row[columns.page_num])
    if (row[columns.level] === '1') {
      pages.set(page, { width: Number(row[columns.width]), height: Number(row[columns.height]) })
    } else if (row[columns.level] === '5' && row[columns.text]?.trim()) {
      const size = pages.get(page)
      if (!size) continue
      words.push({ id: words.length + 1, texto: row[columns.text].trim(), pagina: page,
        pagina_largura: size.width, pagina_altura: size.height,
        coordenadas: { x: Number(row[columns.left]), y: Number(row[columns.top]), largura: Number(row[columns.width]), altura: Number(row[columns.height]) } })
    }
  }
  return { words, selectedIds: result.palavras_selecionadas.map((word) => word.id) }
}
