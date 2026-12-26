import { Plus, ZoomIn, ZoomOut } from 'lucide-react'
import { memo, useMemo, useState } from 'react'
import { db } from '../lib/db'
import { count, plural } from '../lib/format'
import type { Analysis } from '../lib/genetics'
import { go, type Pair } from '../lib/hooks'
import type { DogMap, Sex } from '../lib/types'
import { DogPicker } from './DogPicker'

interface Slot {
  childId?: string
  sex: Sex
}

/** Common ancestors numbered by weight: the number, not only the colour, links them across the tree. */
export function marksOf(a: Analysis) {
  return new Map(a.common.filter((c) => c.contribution > 0).map((c, i) => [c.id, i + 1]))
}

const Branch = memo(function Branch({ id, slot, gen, depth, dogs, marks, common, ask }: {
  id?: string
  slot: Slot
  gen: number
  depth: number
  dogs: DogMap
  marks: Map<string, number>
  common: Set<string>
  ask: (s: Slot) => void
}) {
  const dog = id ? dogs.get(id) : undefined
  const side = slot.sex === 'M' ? 'sire' : 'dam'
  if (!dog)
    return (
      <li>
        <button type="button" className={`node missing ${side}`} onClick={() => ask(slot)}>
          <span><Plus aria-hidden />{slot.sex === 'M' ? 'Père' : 'Mère'}</span>
        </button>
      </li>
    )
  const mark = marks.get(dog.id)
  const cls = mark ? `marked m${mark <= 6 ? mark : 'x'}` : common.has(dog.id) ? 'behind' : ''
  return (
    <li>
      <a className={`node ${side} ${cls}`} href={`#/chien/${dog.id}`}>
        <span>
          {mark && <i title="Ancêtre commun">{mark}</i>}
          <b>{dog.name}</b>
          {gen <= 4 && <small>{[dog.birth?.slice(0, 4), dog.color].filter(Boolean).join(', ')}</small>}
        </span>
      </a>
      {gen < depth && (
        <ul>
          <Branch id={dog.sireId} slot={{ childId: dog.id, sex: 'M' }} {...{ gen: gen + 1, depth, dogs, marks, common, ask }} />
          <Branch id={dog.damId} slot={{ childId: dog.id, sex: 'F' }} {...{ gen: gen + 1, depth, dogs, marks, common, ask }} />
        </ul>
      )}
    </li>
  )
})

const ZOOMS = [0.4, 0.6, 0.8, 1]

export function Tree({ dogs, pair, childId, analysis, onPair }: {
  dogs: DogMap
  pair: Pair
  /** The dog whose pedigree this is; undefined for the simulated litter. */
  childId?: string
  analysis: Analysis
  onPair?: (p: Pair) => void
}) {
  const [slot, setSlot] = useState<Slot>()
  const [zoom, setZoom] = useState(3)
  const marks = useMemo(() => marksOf(analysis), [analysis])
  const common = useMemo(() => new Set(analysis.common.map((c) => c.id)), [analysis])
  const depth = analysis.generations
  const pick = async (id: string) => {
    const key = slot!.sex === 'M' ? 'sireId' : 'damId'
    if (slot!.childId) await db.dogs.update(slot!.childId, { [key]: id })
    else onPair?.({ ...pair, [key]: id })
  }
  const shared = { gen: 1, depth, dogs, marks, common, ask: setSlot }
  return (
    <>
      <div className="treebar">
        <span>{plural(analysis.known, 'position connue', 'positions connues')} sur {count(analysis.total)}</span>
        <button type="button" className="icon" aria-label="Réduire l’arbre" disabled={zoom === 0} onClick={() => setZoom(zoom - 1)}><ZoomOut /></button>
        <button type="button" className="icon" aria-label="Agrandir l’arbre" disabled={zoom === 3} onClick={() => setZoom(zoom + 1)}><ZoomIn /></button>
      </div>
      <div className="treescroll" tabIndex={0} role="region" aria-label={`Arbre sur ${depth} générations`}>
        <div style={{ zoom: ZOOMS[zoom] }}>
          <ol className="gens" aria-hidden>
            {Array.from({ length: depth }, (_, i) => <li key={i}>{i === 0 ? 'Parents' : `${i + 1}ᵉ`}</li>)}
          </ol>
          <ul className="tree">
            <Branch id={pair.sireId} slot={{ childId, sex: 'M' }} {...shared} />
            <Branch id={pair.damId} slot={{ childId, sex: 'F' }} {...shared} />
          </ul>
        </div>
      </div>
      {slot && (
        <DogPicker dogs={dogs} sex={slot.sex} childId={slot.childId} onPick={pick} onClose={() => setSlot(undefined)}
          title={`${slot.sex === 'M' ? 'Père' : 'Mère'}${slot.childId ? ` de ${dogs.get(slot.childId)?.name}` : ' de la portée'}`} />
      )}
    </>
  )
}

export const openTree = (childId: string | undefined, depth: number) =>
  go(childId ? `chien/${childId}/arbre/${depth}` : `arbre/${depth}`)
