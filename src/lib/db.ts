import Dexie, { type Table } from 'dexie'
import type { Dog } from './types'

class BeardieDb extends Dexie {
  dogs!: Table<Dog, string>
  photos!: Table<{ id: string; blob: Blob }, string>
  constructor() {
    super('beardie-mariage')
    this.version(1).stores({ dogs: 'id, name, sireId, damId', photos: 'id' })
  }
}

export const db = new BeardieDb()
export const newId = () => crypto.randomUUID()

/** Ask the browser not to evict the records. Harmless when refused. */
export function keepStorage() {
  navigator.storage?.persist?.().catch(() => false)
}

export async function removeDog(id: string) {
  await db.transaction('rw', db.dogs, db.photos, async () => {
    await db.dogs.where('sireId').equals(id).modify((d) => void delete d.sireId)
    await db.dogs.where('damId').equals(id).modify((d) => void delete d.damId)
    await db.dogs.delete(id)
    await db.photos.delete(id)
  })
}

export async function removeDemo() {
  const ids = (await db.dogs.toArray()).filter((d) => d.demo).map((d) => d.id)
  for (const id of ids) await removeDog(id)
}

/** Shrinks a phone photo to a reasonable JPEG. */
export async function shrinkPhoto(file: Blob, max = 1200): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
    const c = document.createElement('canvas')
    c.width = Math.round(img.naturalWidth * k)
    c.height = Math.round(img.naturalHeight * k)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    return await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('photo'))), 'image/jpeg', 0.82))
  } finally {
    URL.revokeObjectURL(url)
  }
}
