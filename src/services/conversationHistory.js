const DATABASE = 'dpo-vision-history'
const STORE = 'conversations'

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('O histórico está bloqueado por outra aba.'))
  })
}

async function transaction(mode, operation) {
  const database = await openDatabase()
  try {
    return await new Promise((resolve, reject) => {
      const tx = database.transaction(STORE, mode)
      const request = operation(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(request.result)
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error || new Error('Operação cancelada.'))
    })
  } finally { database.close() }
}

export async function listConversations() {
  const records = await transaction('readonly', (store) => store.getAll())
  return records.map(({ id, query, updatedAt, documents }) => ({ id, query, updatedAt, count: documents.length }))
    .sort((a, b) => b.updatedAt - a.updatedAt)
}
export const getConversation = (id) => transaction('readonly', (store) => store.get(id))
export const saveConversation = (record) => transaction('readwrite', (store) => store.put(record))
export const deleteConversation = (id) => transaction('readwrite', (store) => store.delete(id))
