import { ancestorsOf, canBeParent } from './genetics'
import type { Dog, DogMap, Sex } from './types'

/** Dog fields that hold free text, with the CSV headings that fill them. */
const HEADINGS: Record<string, string[]> = {
  name: ['nom', 'name', 'chien', 'dog', 'registered name', 'nom complet'],
  sex: ['sexe', 'sex', 'gender'],
  sire: ['pere', 'sire', 'father', 'etalon'],
  dam: ['mere', 'dam', 'mother', 'lice'],
  birth: ['naissance', 'date de naissance', 'ne le', 'dob', 'birth', 'date of birth', 'born'],
  death: ['deces', 'date de deces', 'death', 'date of death', 'died'],
  reg: ['lof', 'numero', 'n lof', 'numero lof', 'registration', 'registration number', 'reg', 'reg no'],
  chip: ['puce', 'identification', 'microchip', 'chip'],
  color: ['couleur', 'robe', 'color', 'colour'],
  height: ['taille', 'height'],
  titles: ['titres', 'titles'],
  cotation: ['cotation'],
  breeder: ['eleveur', 'producteur', 'breeder'],
  owner: ['proprietaire', 'owner'],
  country: ['pays', 'country'],
  hips: ['hanches', 'dysplasie', 'hips', 'hd'],
  eyes: ['yeux', 'eyes'],
  dna: ['adn', 'dna', 'tests adn'],
  genomicCoi: ['coi genomique', 'genomic coi'],
  health: ['sante', 'health'],
  temperament: ['caractere', 'temperament'],
  url: ['lien', 'url', 'link'],
  notes: ['notes', 'remarques', 'comments'],
}

export const norm = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '')
  const first = clean.split(/\r?\n/, 1)[0]
  const sep = ['\t', ';', ','].reduce((a, b) => (first.split(b).length > first.split(a).length ? b : a))
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i]
    if (quoted) {
      if (c !== '"') cell += c
      else if (clean[i + 1] === '"') (cell += '"'), i++
      else quoted = false
    } else if (c === '"' && cell === '') quoted = true
    else if (c === sep) row.push(cell.trim()), (cell = '')
    else if (c === '\n') row.push(cell.trim()), rows.push(row), (row = []), (cell = '')
    else if (c !== '\r') cell += c
  }
  row.push(cell.trim())
  rows.push(row)
  return rows.filter((r) => r.some(Boolean))
}

export interface MergeReport {
  dogs: Dog[]
  added: number
  completed: number
  warnings: string[]
}

const year = (s?: string) => s?.match(/(?:18|19|20)\d\d/)?.[0]

/** Finds the same dog in the herd: registration number first, then name and year. */
class Matcher {
  private byReg = new Map<string, Dog>()
  private byName = new Map<string, Dog[]>()
  constructor(dogs: Iterable<Dog>) {
    for (const d of dogs) this.add(d)
  }
  add(d: Dog) {
    if (d.reg) this.byReg.set(norm(d.reg), d)
    const k = norm(d.name)
    const list = this.byName.get(k) ?? []
    if (!list.includes(d)) this.byName.set(k, [...list, d])
  }
  find(d: { name: string; reg?: string; birth?: string; sex?: Sex }): Dog | undefined {
    const reg = d.reg && this.byReg.get(norm(d.reg))
    if (reg) return reg
    const same = (this.byName.get(norm(d.name)) ?? []).filter(
      (o) =>
        (!d.sex || o.sex === d.sex) &&
        !(year(d.birth) && year(o.birth) && year(d.birth) !== year(o.birth)) &&
        !(d.reg && o.reg),
    )
    return same.length === 1 ? same[0] : undefined
  }
}

/** Adds what is missing and never overwrites what is already recorded. */
function fill(target: Dog, from: Partial<Dog>) {
  let changed = false
  for (const [k, v] of Object.entries(from)) {
    if (['id', 'sex', 'demo', 'sireId', 'damId'].includes(k) || !v || target[k as keyof Dog]) continue
    Object.assign(target, { [k]: v })
    changed = true
  }
  return changed
}

function link(map: DogMap, child: Dog, key: 'sireId' | 'damId', parent: Dog, warnings: string[]) {
  if (child[key] === parent.id) return false
  if (child[key]) {
    warnings.push(`${child.name} : ${key === 'sireId' ? 'père' : 'mère'} différent(e) dans le fichier (${parent.name}), fiche actuelle conservée.`)
    return false
  }
  if (!canBeParent(map, child.id, parent.id)) {
    warnings.push(`${parent.name} ne peut pas être parent de ${child.name} : il ou elle en descend.`)
    return false
  }
  child[key] = parent.id
  return true
}

export function mergeCsv(existing: Dog[], text: string, newId: () => string): MergeReport {
  const rows = parseCsv(text)
  const head = (rows.shift() ?? []).map(norm)
  const col: Record<string, number> = {}
  for (const [field, names] of Object.entries(HEADINGS)) {
    const i = head.findIndex((h) => names.includes(h))
    if (i >= 0) col[field] = i
  }
  if (col.name === undefined) throw new Error('La première ligne doit contenir au moins une colonne « nom ».')

  const map: DogMap = new Map(existing.map((d) => [d.id, { ...d }]))
  const match = new Matcher(map.values())
  const added = new Set<string>()
  const completed = new Set<string>()
  const warnings: string[] = []
  const guessed = new Set<string>()
  const create = (d: Omit<Dog, 'id'>) => {
    const dog = { ...d, id: newId() }
    map.set(dog.id, dog)
    match.add(dog)
    added.add(dog.id)
    return dog
  }

  const pending: { dog: Dog; sire?: string; dam?: string }[] = []
  for (const r of rows) {
    const get = (f: string) => (col[f] === undefined ? '' : (r[col[f]] ?? ''))
    const name = get('name')
    if (!name) continue
    const s = norm(get('sex'))
    const sex: Sex | undefined = /^(m|male|dog|macho)$/.test(s) ? 'M' : /^(f|female|femelle|bitch)$/.test(s) ? 'F' : undefined
    const fields: Partial<Dog> = {}
    for (const f of Object.keys(HEADINGS)) if (!['name', 'sex', 'sire', 'dam'].includes(f) && get(f)) Object.assign(fields, { [f]: get(f) })
    let dog = match.find({ name, sex, reg: fields.reg, birth: fields.birth })
    if (dog) {
      if (fill(dog, fields) && !added.has(dog.id)) completed.add(dog.id)
      match.add(dog)
    } else {
      dog = create({ ...fields, name, sex: sex ?? 'M' })
      if (!sex) guessed.add(dog.id)
    }
    pending.push({ dog, sire: get('sire'), dam: get('dam') })
  }
  for (const { dog, sire, dam } of pending) {
    for (const [name, sex, key] of [[sire, 'M', 'sireId'], [dam, 'F', 'damId']] as const) {
      if (!name) continue
      let p = match.find({ name, sex })
      if (!p) {
        const g = match.find({ name })
        if (g && guessed.has(g.id)) (g.sex = sex), (p = g)
      }
      p ??= create({ name, sex })
      guessed.delete(p.id)
      if (link(map, dog, key, p, warnings) && !added.has(dog.id)) completed.add(dog.id)
    }
  }
  if (guessed.size) warnings.push(`${guessed.size} chien(s) sans sexe indiqué, enregistrés comme mâles : à vérifier.`)
  return { dogs: [...map.values()], added: added.size, completed: completed.size, warnings }
}

export interface Backup {
  app: 'beardie-mariage'
  version: 1
  date: string
  dogs: Dog[]
  photos: Record<string, string>
}

export function parseBackup(text: string): Backup {
  let b: Backup
  try {
    b = JSON.parse(text)
  } catch {
    throw new Error('Ce fichier est illisible.')
  }
  const ok = b?.app === 'beardie-mariage' && Array.isArray(b.dogs) &&
    b.dogs.every((d) => d && typeof d.id === 'string' && typeof d.name === 'string' && (d.sex === 'M' || d.sex === 'F'))
  if (!ok) throw new Error('Ce fichier ne vient pas de Beardie Mariage.')
  return b
}

/** Merges another breeder's records. `ids` maps their dogs to ours, for the photos. */
export function mergeBackup(existing: Dog[], backup: Backup): MergeReport & { ids: Map<string, string> } {
  const map: DogMap = new Map(existing.map((d) => [d.id, { ...d }]))
  const match = new Matcher(map.values())
  const ids = new Map<string, string>()
  const completed = new Set<string>()
  const warnings: string[] = []
  let added = 0
  for (const d of backup.dogs) {
    const mine = map.get(d.id) ?? match.find(d)
    if (mine) {
      ids.set(d.id, mine.id)
      if (fill(mine, d)) completed.add(mine.id)
    } else {
      const { sireId: _s, damId: _d, ...rest } = d
      map.set(d.id, rest)
      ids.set(d.id, d.id)
      match.add(rest)
      added++
    }
  }
  for (const d of backup.dogs) {
    const child = map.get(ids.get(d.id)!)!
    for (const key of ['sireId', 'damId'] as const) {
      const parent = map.get(ids.get(d[key] ?? '') ?? '')
      if (parent) link(map, child, key, parent, warnings)
    }
  }
  return { dogs: [...map.values()], added, completed: completed.size, warnings, ids }
}

export function makeBackup(dogs: Dog[], photos: Record<string, string>, onlyId?: string): Backup {
  let list = dogs
  if (onlyId) {
    const keep = ancestorsOf(new Map(dogs.map((d) => [d.id, d])), onlyId).add(onlyId)
    list = dogs.filter((d) => keep.has(d.id))
  }
  const kept = new Set(list.map((d) => d.id))
  return {
    app: 'beardie-mariage',
    version: 1,
    date: new Date().toISOString(),
    dogs: list,
    photos: Object.fromEntries(Object.entries(photos).filter(([id]) => kept.has(id))),
  }
}
