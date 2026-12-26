import { Download, FileInput, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { db, keepStorage, newId, removeDemo } from '../lib/db'
import { DEMO_PAIR, demoDogs } from '../lib/demo'
import { makeBackup, mergeBackup, mergeCsv, parseBackup, type MergeReport } from '../lib/exchange'
import { plural } from '../lib/format'
import type { Pair } from '../lib/hooks'
import type { DogMap } from '../lib/types'

const toDataUrl = (b: Blob) =>
  new Promise<string>((ok, no) => {
    const r = new FileReader()
    r.onload = () => ok(r.result as string)
    r.onerror = () => no(r.error)
    r.readAsDataURL(b)
  })
/** Only inline images: an imported file must not make the app fetch anything. */
function fromDataUrl(s: string): Blob | undefined {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(s)
  return m ? new Blob([Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0))], { type: m[1] }) : undefined
}

export async function shareBackup(onlyId?: string) {
  const photos: Record<string, string> = {}
  for (const p of await db.photos.toArray()) photos[p.id] = await toDataUrl(p.blob)
  const backup = makeBackup(await db.dogs.toArray(), photos, onlyId)
  const name = `beardie-${onlyId ? 'chien' : 'sauvegarde'}-${backup.date.slice(0, 10)}.json`
  const file = new File([JSON.stringify(backup)], name, { type: 'application/json' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return true
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
  return true
}

export async function loadDemo(setPair: (p: Pair) => void) {
  await db.dogs.bulkPut(demoDogs())
  setPair(DEMO_PAIR)
}

export function DataPage({ dogs, setPair }: { dogs: DogMap; setPair: (p: Pair) => void }) {
  const [report, setReport] = useState<MergeReport>()
  const [error, setError] = useState('')
  const [last, setLast] = useState(() => localStorage.getItem('beardie-backup'))
  const demo = [...dogs.values()].filter((d) => d.demo).length

  const read = async (f?: File) => {
    if (!f) return
    setError('')
    setReport(undefined)
    try {
      const text = await f.text()
      const mine = [...dogs.values()]
      if (text.trimStart().startsWith('{')) {
        const backup = parseBackup(text)
        const r = mergeBackup(mine, backup)
        await db.transaction('rw', db.dogs, db.photos, async () => {
          await db.dogs.bulkPut(r.dogs)
          const have = new Set(await db.photos.toCollection().primaryKeys())
          for (const [id, url] of Object.entries(backup.photos ?? {})) {
            const to = r.ids.get(id)
            const blob = fromDataUrl(url)
            if (to && blob && !have.has(to)) await db.photos.put({ id: to, blob })
          }
        })
        setReport(r)
      } else {
        const r = mergeCsv(mine, text, newId)
        await db.dogs.bulkPut(r.dogs)
        setReport(r)
      }
      keepStorage()
    } catch (e) {
      setError((e as Error).message)
    }
  }
  const save = async () => {
    try {
      if (!(await shareBackup())) return
      const now = new Date().toLocaleDateString('fr-FR')
      localStorage.setItem('beardie-backup', now)
      setLast(now)
    } catch {
      setError('La sauvegarde n’a pas pu être créée.')
    }
  }

  return (
    <>
      <h1>Données</h1>
      <section className="panel">
        <h2>Sauvegarder et partager</h2>
        <p>Vos fiches et photos restent sur ce téléphone. Gardez une copie dans Fichiers, ou envoyez-la à un autre éleveur.</p>
        <button type="button" className="button primary" disabled={!dogs.size} onClick={() => void save()}><Download aria-hidden /> Créer une sauvegarde</button>
        <p className="muted">{last ? `Dernière sauvegarde : ${last}.` : 'Aucune sauvegarde pour le moment.'}</p>
      </section>
      <section className="panel">
        <h2>Importer</h2>
        <p>Sauvegarde d’un éleveur (.json) ou tableau (.csv). Vos informations ne sont jamais écrasées : seules les cases vides sont complétées.</p>
        <label className="button file"><FileInput aria-hidden /> Choisir un fichier
          <input type="file" accept=".json,.csv,.txt,.tsv,application/json,text/csv,text/plain" onChange={(e) => { void read(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        {error && <p className="notice" role="alert">{error}</p>}
        {report && (
          <div role="status">
            <p><b>{plural(report.added, 'chien ajouté', 'chiens ajoutés')}, {plural(report.completed, 'fiche complétée', 'fiches complétées')}.</b></p>
            {report.warnings.slice(0, 20).map((w) => <p className="notice" key={w}>{w}</p>)}
            {report.warnings.length > 20 && <p className="muted">Et {report.warnings.length - 20} autres remarques.</p>}
          </div>
        )}
        <details>
          <summary>Colonnes reconnues dans un tableau</summary>
          <p>Première ligne : <b>nom</b> (obligatoire), sexe, père, mère, naissance, LOF, robe, taille, titres, cotation, hanches, yeux, ADN, éleveur, propriétaire, pays, lien, notes. Les titres anglais (name, sire, dam…) marchent aussi. Depuis Excel : Enregistrer sous, puis CSV UTF-8.</p>
        </details>
      </section>
      <section className="panel">
        <h2>Où trouver les généalogies</h2>
        <p>Beardies Online n’autorise pas la copie automatique de sa base sans accord. Consultez ces sites, puis reportez les ancêtres dans l’arbre.</p>
        <ul className="links">
          <li><a href="https://beardiesonline.nl/en/" target="_blank" rel="noreferrer">Beardies Online</a> plus de 154 000 Bearded Collies</li>
          <li><a href="https://www.centrale-canine.fr/lofselect" target="_blank" rel="noreferrer">LOF Select</a> Société Centrale Canine</li>
        </ul>
      </section>
      <section className="panel">
        <h2>Exemple</h2>
        <p>Une lignée de chiens inventés, pour découvrir le calcul et les arbres.</p>
        {demo
          ? <button type="button" className="button" onClick={() => void removeDemo()}><Trash2 aria-hidden /> Effacer les {demo} chiens fictifs</button>
          : <button type="button" className="button" onClick={() => void loadDemo(setPair)}>Charger l’exemple</button>}
      </section>
      <section className="panel">
        <h2>Comment le taux est calculé</h2>
        <p>Coefficient de Wright, sur la généalogie coupée à 5 puis 10 générations, les parents comptant pour la première. La consanguinité propre des ancêtres communs est prise en compte. Les ancêtres les plus anciens sont supposés sans parenté.</p>
        <p>Repères sur 5 générations : cousins germains 6,25 %, demi-frère et sœur 12,5 %, frère et sœur 25 %.</p>
        <p>Repères sur 10 générations : médiane 22,5 % et 31,9 % pour 9 chiens sur 10, calculés sur 2 704 Beardies du registre <a href="https://beaconforhealth.org/genetic_considerations.html" target="_blank" rel="noreferrer">BeaCon</a> (avril 2016). Leur logiciel peut différer légèrement du nôtre.</p>
        <p>Cette aide ne remplace ni les tests de santé, ni l’avis d’un vétérinaire ou du club de race.</p>
      </section>
    </>
  )
}
