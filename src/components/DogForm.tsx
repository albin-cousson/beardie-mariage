import { Camera, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { db, keepStorage, newId, removeDog, shrinkPhoto } from '../lib/db'
import { go, usePhoto } from '../lib/hooks'
import type { Dog, DogMap, Sex } from '../lib/types'
import { LABELS } from './DogCard'
import { DogPicker } from './DogPicker'

const LONG = new Set<keyof Dog>(['titles', 'dna', 'health', 'temperament', 'notes'])

export function DogForm({ dogs, dog }: { dogs: DogMap; dog?: Dog }) {
  const [d, setD] = useState<Dog>(() => dog ?? { id: newId(), name: '', sex: 'M' })
  const [blob, setBlob] = useState<Blob | null>()
  const [preview, setPreview] = useState<string>()
  const [error, setError] = useState('')
  const [picking, setPicking] = useState<Sex>()
  const saved = usePhoto(d.id)
  const photo = blob === null ? undefined : (preview ?? saved)
  const set = (k: keyof Dog, v?: string) => setD((x) => ({ ...x, [k]: v || undefined }))
  // A dog already used as a parent keeps its sex, or the pedigrees would break.
  const isParent = !!dog && [...dogs.values()].some((x) => x.sireId === d.id || x.damId === d.id)

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  const choosePhoto = async (f?: File) => {
    if (!f) return
    try {
      const b = await shrinkPhoto(f)
      setBlob(b)
      setPreview(URL.createObjectURL(b))
      setError('')
    } catch {
      setError('Cette image est illisible. Essayez une photo JPEG ou PNG.')
    }
  }
  const save = async () => {
    const name = d.name.trim()
    if (!name) return setError('Indiquez le nom du chien.')
    try {
      await db.transaction('rw', db.dogs, db.photos, async () => {
        await db.dogs.put({ ...d, name })
        if (blob) await db.photos.put({ id: d.id, blob })
        if (blob === null) await db.photos.delete(d.id)
      })
      keepStorage()
      location.replace(`#/chien/${d.id}`)
    } catch {
      setError('Enregistrement impossible : l’espace de stockage est peut-être plein.')
    }
  }
  const remove = async () => {
    if (!confirm(`Supprimer ${d.name} ? Ses descendants perdront ce parent.`)) return
    await removeDog(d.id)
    go('chiens')
  }

  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); void save() }}>
      <h1>{dog ? 'Modifier la fiche' : 'Nouveau chien'}</h1>
      <label className="photopick">
        {photo ? <img src={photo} alt="Photo choisie" /> : <Camera aria-hidden strokeWidth={1.25} />}
        <span>{photo ? 'Changer la photo' : 'Ajouter une photo'}</span>
        <input type="file" accept="image/*" onChange={(e) => void choosePhoto(e.target.files?.[0])} />
      </label>
      {photo && <button type="button" className="quiet" onClick={() => { setBlob(null); setPreview(undefined) }}>Retirer la photo</button>}
      <label>Nom avec affixe<input value={d.name} onChange={(e) => set('name', e.target.value)} autoCapitalize="words" autoComplete="off" /></label>
      <fieldset disabled={isParent}>
        <legend>Sexe</legend>
        <div className="segmented">
          {(['M', 'F'] as const).map((s) => (
            <button key={s} type="button" aria-pressed={d.sex === s} onClick={() => setD({ ...d, sex: s })}>{s === 'M' ? 'Mâle' : 'Femelle'}</button>
          ))}
        </div>
        {isParent && <small className="muted">Fixé : ce chien est déjà parent dans une généalogie.</small>}
      </fieldset>
      {(['M', 'F'] as const).map((s) => {
        const key = s === 'M' ? 'sireId' : 'damId'
        const p = dogs.get(d[key] ?? '')
        return (
          <div className="field" key={s}>
            <span>{s === 'M' ? 'Père' : 'Mère'}</span>
            <div>
              <button type="button" className="button" onClick={() => setPicking(s)}>{p ? p.name : 'Choisir ou créer'}</button>
              {p && <button type="button" className="quiet" onClick={() => set(key)}>Retirer</button>}
            </div>
          </div>
        )
      })}
      {LABELS.map(([k, label]) => (
        <label key={k}>
          {label}
          {LONG.has(k)
            ? <textarea rows={2} value={(d[k] as string) ?? ''} onChange={(e) => set(k, e.target.value)} />
            : <input type={k === 'birth' || k === 'death' ? 'date' : 'text'} value={(d[k] as string) ?? ''} onChange={(e) => set(k, e.target.value)} autoComplete="off" />}
        </label>
      ))}
      <label>Lien vers la fiche en ligne<input type="url" inputMode="url" value={d.url ?? ''} onChange={(e) => set('url', e.target.value)} placeholder="https://" /></label>
      {error && <p className="notice" role="alert">{error}</p>}
      <div className="actions">
        <button type="submit" className="button primary">Enregistrer</button>
        <button type="button" className="button" onClick={() => history.back()}>Annuler</button>
      </div>
      {dog && <button type="button" className="quiet danger" onClick={() => void remove()}><Trash2 aria-hidden /> Supprimer ce chien</button>}
      {picking && (
        <DogPicker dogs={dogs} sex={picking} childId={dog?.id} title={picking === 'M' ? 'Père' : 'Mère'}
          onPick={(id) => set(picking === 'M' ? 'sireId' : 'damId', id)} onClose={() => setPicking(undefined)} />
      )}
    </form>
  )
}
