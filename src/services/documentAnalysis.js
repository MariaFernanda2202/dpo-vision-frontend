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
  return result.palavras_selecionadas
}
