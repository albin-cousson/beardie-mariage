import { ArrowLeft, Database, Dog as DogIcon, HeartHandshake, Plus, Search, Share } from 'lucide-react'
import { useState } from 'react'
import { DataPage, loadDemo, shareBackup } from './components/DataPage'
import { DogCard } from './components/DogCard'
import { DogForm } from './components/DogForm'
import { DogPicker } from './components/DogPicker'
import { Report, useAnalyses } from './components/Report'
import { openTree, Tree } from './components/Tree'
import { Depth, Photo } from './components/ui'
import { norm } from './lib/exchange'
import { go, useDogs, usePair, useRoute, type Pair } from './lib/hooks'
import type { DogMap, Sex } from './lib/types'

const inSafari = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches

function Install() {
  const [hidden, hide] = useState(() => !inSafari())
  if (hidden) return null
  return (
    <aside className="notice install">
      <p><b>Installez l’app avant de saisir vos chiens.</b> Dans Safari, touchez Partager, puis « Sur l’écran d’accueil ». L’app installée a sa propre mémoire : les fiches saisies ici n’y seront pas.</p>
      <button type="button" className="quiet" onClick={() => hide(true)}>Masquer</button>
    </aside>
  )
}

function MatingPage({ dogs, pair, setPair }: { dogs: DogMap; pair: Pair; setPair: (p: Pair) => void }) {
  const [picking, setPicking] = useState<Sex>()
  const sire = dogs.get(pair.sireId ?? '')
  const dam = dogs.get(pair.damId ?? '')
  return (
    <>
      <h1>Simuler un mariage</h1>
      <Install />
      <div className="pair">
        {(['M', 'F'] as const).map((s) => {
          const d = s === 'M' ? sire : dam
          const word = s === 'M' ? 'mâle' : 'femelle'
          return (
            <button key={s} type="button" className={s === 'M' ? 'sire' : 'dam'} onClick={() => setPicking(s)}>
              <Photo dog={d} />
              <span>{s === 'M' ? 'Mâle' : 'Femelle'}</span>
              <b>{d ? d.name : `Choisir ${s === 'M' ? 'le' : 'la'} ${word}`}</b>
            </button>
          )
        })}
      </div>
      {sire && dam ? (
        <>
          <Report dogs={dogs} pair={pair} />
          <h2 className="split">Fiche du mâle</h2>
          <DogCard dog={sire} dogs={dogs} />
          <h2 className="split">Fiche de la femelle</h2>
          <DogCard dog={dam} dogs={dogs} />
        </>
      ) : (
        <section className="panel">
          <p>Choisissez les deux parents. L’app calcule la consanguinité des chiots sur 5 et 10 générations et nomme les ancêtres communs.</p>
          {!dogs.size && <button type="button" className="button" onClick={() => void loadDemo(setPair)}>Essayer avec des chiens fictifs</button>}
        </section>
      )}
      {picking && (
        <DogPicker dogs={dogs} sex={picking} title={picking === 'M' ? 'Choisir le mâle' : 'Choisir la femelle'}
          onPick={(id) => setPair({ ...pair, [picking === 'M' ? 'sireId' : 'damId']: id })} onClose={() => setPicking(undefined)} />
      )}
    </>
  )
}

function DogsPage({ dogs }: { dogs: DogMap }) {
  const [q, setQ] = useState('')
  const [limit, setLimit] = useState(100)
  const key = norm(q)
  const list = [...dogs.values()].filter((d) => norm(`${d.name} ${d.reg ?? ''}`).includes(key)).sort((a, b) => a.name.localeCompare(b.name, 'fr'))
  return (
    <>
      <div className="title"><h1>Chiens</h1><a className="button primary" href="#/nouveau"><Plus aria-hidden /> Ajouter</a></div>
      {dogs.size > 0 && (
        <label className="search"><Search aria-hidden /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom ou numéro LOF" aria-label="Chercher un chien" /></label>
      )}
      <ul className="list">
        {list.slice(0, limit).map((d) => (
          <li key={d.id}>
            <a className="row" href={`#/chien/${d.id}`}>
              <Photo dog={d} className="small" />
              <span><b>{d.name}</b><small>{[d.sex === 'M' ? 'Mâle' : 'Femelle', d.birth?.slice(0, 4), d.color, d.demo && 'fictif'].filter(Boolean).join(', ')}</small></span>
            </a>
          </li>
        ))}
      </ul>
      {list.length > limit && <button type="button" className="button" onClick={() => setLimit(limit + 200)}>Afficher la suite ({list.length - limit})</button>}
      {!list.length && <p className="muted">{dogs.size ? 'Aucun chien ne porte ce nom.' : 'Aucun chien pour le moment. Ajoutez vos reproducteurs, puis remontez leur arbre ancêtre par ancêtre.'}</p>}
    </>
  )
}

function TreePage({ dogs, pair, childId, depth, onPair }: { dogs: DogMap; pair: Pair; childId?: string; depth: number; onPair?: (p: Pair) => void }) {
  const r = useAnalyses(dogs, pair)
  const replace = (n: number) => location.replace(childId ? `#/chien/${childId}/arbre/${n}` : `#/arbre/${n}`)
  return (
    <div className="treepage">
      <header>
        <a className="icon" aria-label="Retour" href={childId ? `#/chien/${childId}` : '#/'}><ArrowLeft /></a>
        <h1>{childId ? dogs.get(childId)?.name : 'Arbre des chiots'}</h1>
      </header>
      <Depth value={depth} onChange={replace} />
      {'error' in r ? <p className="notice" role="alert">{r.error}</p>
        : <Tree key={depth} dogs={dogs} pair={pair} childId={childId} analysis={(depth === 5 ? r.five : r.ten)!} onPair={onPair} />}
    </div>
  )
}

export function App() {
  const dogs = useDogs()
  const [pair, setPair] = usePair()
  const route = useRoute()
  if (!dogs) return <main aria-busy="true" />
  const [page = '', id = '', sub, n] = route
  const depthOf = (x?: string) => (x === '10' ? 10 : 5)
  const dog = page === 'chien' ? dogs.get(id) : undefined

  if (page === 'arbre') return <TreePage dogs={dogs} pair={pair} depth={depthOf(id)} onPair={setPair} />
  if (dog && sub === 'arbre') return <TreePage dogs={dogs} pair={dog} childId={dog.id} depth={depthOf(n)} />

  let view
  if (page === 'nouveau') view = <DogForm key="new" dogs={dogs} />
  else if (dog && sub === 'modifier') view = <DogForm key={dog.id} dogs={dogs} dog={dog} />
  else if (dog)
    view = (
      <div key={dog.id}>
        <DogCard dog={dog} dogs={dogs} />
        <div className="actions">
          <button type="button" className="button primary" onClick={() => { setPair({ ...pair, [dog.sex === 'M' ? 'sireId' : 'damId']: dog.id }); go('') }}><HeartHandshake aria-hidden /> Simuler un mariage</button>
          <button type="button" className="button" onClick={() => void shareBackup(dog.id)}><Share aria-hidden /> Partager la fiche</button>
        </div>
        {dog.sireId || dog.damId ? <Report dogs={dogs} pair={dog} childId={dog.id} />
          : <button type="button" className="button" onClick={() => openTree(dog.id, 5)}>Saisir ses ancêtres</button>}
      </div>
    )
  else if (page === 'chien') view = <p className="notice">Cette fiche n’existe plus. <a href="#/chiens">Voir les chiens</a></p>
  else if (page === 'chiens') view = <DogsPage dogs={dogs} />
  else if (page === 'donnees') view = <DataPage dogs={dogs} setPair={setPair} />
  else view = <MatingPage dogs={dogs} pair={pair} setPair={setPair} />

  const tabs = [['', 'Mariage', HeartHandshake], ['chiens', 'Chiens', DogIcon], ['donnees', 'Données', Database]] as const
  const current = ['chien', 'nouveau'].includes(page) ? 'chiens' : page
  return (
    <>
      <main>{view}</main>
      <nav aria-label="Navigation principale">
        {tabs.map(([path, label, Icon]) => (
          <a key={path} href={`#/${path}`} aria-current={current === path ? 'page' : undefined}><Icon aria-hidden /> {label}</a>
        ))}
      </nav>
    </>
  )
}
