import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { db, keepStorage, newId } from '../lib/db'
import { norm } from '../lib/exchange'
import { canBeParent } from '../lib/genetics'
import type { Dog, DogMap, Sex } from '../lib/types'
import { Photo, Sheet } from './ui'

/** Choose a recorded dog, or create it by typing its name. */
export function DogPicker({ dogs, sex, title, childId, onPick, onClose }: {
  dogs: DogMap
  sex: Sex
  title: string
  /** Set when choosing a parent: rules out this dog's own descendants. */
  childId?: string
  onPick: (id: string) => void | Promise<unknown>
  onClose: () => void
}) {
  const [q, setQ] = useState('')
  const all = useMemo(
    () => [...dogs.values()].filter((d) => d.sex === sex && (!childId || canBeParent(dogs, childId, d.id))).sort((a, b) => a.name.localeCompare(b.name, 'fr')),
    [dogs, sex, childId],
  )
  const key = norm(q)
  const found = all.filter((d) => norm(`${d.name} ${d.reg ?? ''}`).includes(key))
  const exact = found.some((d) => norm(d.name) === key)
  const choose = async (id: string) => {
    await onPick(id)
    onClose()
  }
  const create = async () => {
    const dog: Dog = { id: newId(), name: q.trim(), sex }
    await db.dogs.add(dog)
    keepStorage()
    await choose(dog.id)
  }
  return (
    <Sheet title={title} onClose={onClose}>
      <input type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom ou numéro LOF" aria-label="Chercher ou saisir un nom" autoCapitalize="words" autoComplete="off" />
      {key && !exact && (
        <button type="button" className="row create" onClick={create}>
          <Plus aria-hidden /> <span>Créer « {q.trim()} »</span>
        </button>
      )}
      <ul className="list">
        {found.slice(0, 60).map((d) => (
          <li key={d.id}>
            <button type="button" className="row" onClick={() => choose(d.id)}>
              <Photo dog={d} className="small" />
              <span><b>{d.name}</b><small>{[d.birth?.slice(0, 4), d.color, d.reg].filter(Boolean).join(', ')}</small></span>
            </button>
          </li>
        ))}
      </ul>
      {!found.length && !key && <p className="muted">Aucun {sex === 'M' ? 'mâle' : 'chien femelle'} enregistré. Tapez un nom pour créer la fiche.</p>}
      {found.length > 60 && <p className="muted">{found.length - 60} autres : précisez le nom.</p>}
    </Sheet>
  )
}
