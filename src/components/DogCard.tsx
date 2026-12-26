import { Pencil } from 'lucide-react'
import { date } from '../lib/format'
import type { Dog, DogMap } from '../lib/types'
import { Photo } from './ui'

export const LABELS: [keyof Dog, string][] = [
  ['reg', 'N° LOF'], ['chip', 'Identification'], ['birth', 'Naissance'], ['death', 'Décès'], ['color', 'Robe'],
  ['height', 'Taille au garrot'], ['cotation', 'Cotation'], ['titles', 'Titres'], ['hips', 'Hanches'], ['eyes', 'Yeux'],
  ['dna', 'Tests ADN'], ['genomicCoi', 'Consanguinité génomique'], ['health', 'Santé'], ['temperament', 'Caractère'],
  ['breeder', 'Éleveur'], ['owner', 'Propriétaire'], ['country', 'Pays'], ['notes', 'Notes'],
]
const HEALTH = new Set<keyof Dog>(['hips', 'eyes', 'dna'])

/** Full record. Health tests are listed even when empty: a missing test matters before a mating. */
export function DogCard({ dog, dogs }: { dog: Dog; dogs: DogMap }) {
  const parent = (id?: string) => {
    const p = dogs.get(id ?? '')
    return p ? <a href={`#/chien/${p.id}`}>{p.name}</a> : <span className="muted">Inconnu</span>
  }
  return (
    <article className="card">
      <Photo dog={dog} className="large" />
      <header>
        <h2>{dog.name}</h2>
        <a className="button" href={`#/chien/${dog.id}/modifier`}><Pencil aria-hidden /> Modifier</a>
      </header>
      {dog.demo && <p className="notice">Chien fictif, pour l’exemple.</p>}
      <dl>
        <div><dt>Sexe</dt><dd>{dog.sex === 'M' ? 'Mâle' : 'Femelle'}</dd></div>
        <div><dt>Père</dt><dd>{parent(dog.sireId)}</dd></div>
        <div><dt>Mère</dt><dd>{parent(dog.damId)}</dd></div>
        {LABELS.map(([k, label]) => {
          const v = dog[k] as string | undefined
          if (!v && !HEALTH.has(k)) return null
          return (
            <div key={k}><dt>{label}</dt><dd>{v ? (k === 'birth' || k === 'death' ? date(v) : v) : <span className="muted">Non renseigné</span>}</dd></div>
          )
        })}
        {dog.url && /^https?:\/\//.test(dog.url) && (
          <div><dt>Fiche en ligne</dt><dd><a href={dog.url} target="_blank" rel="noreferrer">Ouvrir</a></dd></div>
        )}
      </dl>
    </article>
  )
}
