
const DB_NAME = 'npulse-commerce'
const DB_VERSION = 1
const STORE_NAME = 'orderFiles'

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)

    request.onupgradeneeded = () => {
      const db = request.result

      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' })
      }
    }

    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function saveOrderPhotos(orderId, files) {
  const db = await openDatabase()

  try {
    const savedPhotos = await Promise.all(
      files.map(async (file, index) => {
        const photo = {
          id: `${orderId}-${Date.now()}-${index}`,
          orderId,
          name: file.name,
          type: file.type,
          blob: file,
        }

        await new Promise((resolve, reject) => {
          const transaction = db.transaction(STORE_NAME, 'readwrite')
          transaction.objectStore(STORE_NAME).put(photo)
          transaction.oncomplete = resolve
          transaction.onerror = () => reject(transaction.error)
          transaction.onabort = () => reject(transaction.error)
        })

        return { id: photo.id, name: photo.name }
      }),
    )

    return savedPhotos
  } finally {
    db.close()
  }
}

export async function getOrderPhotos(orderId) {
  const db = await openDatabase()

  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readonly')
      const request = transaction.objectStore(STORE_NAME).getAll()

      request.onsuccess = () => {
        resolve(
          request.result
            .filter((photo) => photo.orderId === orderId)
            .map((photo) => ({
              id: photo.id,
              name: photo.name,
              type: photo.type,
              url: URL.createObjectURL(photo.blob),
            })),
        )
      }

      request.onerror = () => reject(request.error)
    })
  } finally {
    db.close()
  }
}

export async function deleteOrderPhotos(orderId) {
  const db = await openDatabase()

  try {
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite')
      const store = transaction.objectStore(STORE_NAME)
      const request = store.getAll()

      request.onsuccess = () => {
        request.result
          .filter((photo) => photo.orderId === orderId)
          .forEach((photo) => store.delete(photo.id))
      }

      transaction.oncomplete = resolve
      transaction.onerror = () => reject(transaction.error)
      transaction.onabort = () => reject(transaction.error)
    })
  } finally {
    db.close()
  }
}
