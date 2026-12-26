import { describe, expect, it } from 'vitest'
import { makeBackup, mergeBackup, mergeCsv, parseBackup, parseCsv } from './exchange'
import type { Dog } from './types'

let n = 0
const id = () => `new${n++}`

describe('CSV import', () => {
  it('reads quotes, separators and a BOM', () => {
    expect(parseCsv('\uFEFFnom;titres\r\n"A ""B""";"x;y"\n')).toEqual([['nom', 'titres'], ['A "B"', 'x;y']])
  })

  it('creates missing parents once and guesses their sex', () => {
    const r = mergeCsv([], 'Nom,Sexe,Père,Mère,Né le\nFils,M,Papa,Maman,2020-01-01\nFille,femelle,Papa,Maman,\nPapa,,Papy,,', id)
    expect(r.dogs).toHaveLength(5)
    const by = (x: string) => r.dogs.find((d) => d.name === x)!
    expect(by('Fils').sireId).toBe(by('Papa').id)
    expect(by('Fille').damId).toBe(by('Maman').id)
    expect(by('Maman').sex).toBe('F')
    expect(by('Papa').sireId).toBe(by('Papy').id)
    expect(r.warnings).toEqual([])
  })

  it('recognises a dam listed without a sex', () => {
    const r = mergeCsv([], 'name,dam\nMaman,\nFille,Maman', id)
    expect(r.dogs).toHaveLength(2)
    expect(r.dogs.find((d) => d.name === 'Maman')!.sex).toBe('F')
  })

  it('fills blanks without overwriting, and reports conflicts', () => {
    const mine: Dog[] = [
      { id: 'a', name: 'Élan', sex: 'M', color: 'noir', sireId: 'p' },
      { id: 'p', name: 'Père', sex: 'M' },
    ]
    const r = mergeCsv(mine, 'nom;sexe;robe;lof;pere\nELAN;M;bleu;123;Autre', id)
    expect(r.dogs.find((d) => d.id === 'a')).toMatchObject({ color: 'noir', reg: '123', sireId: 'p' })
    expect(r.warnings).toHaveLength(1)
  })

  it('refuses a loop', () => {
    const r = mergeCsv([], 'nom,sexe,pere\nA,M,B\nB,M,A', id)
    expect(r.warnings).toHaveLength(1)
  })

  it('needs a name column', () => {
    expect(() => mergeCsv([], 'x,y\n1,2', id)).toThrow(/nom/)
  })
})

describe('backup', () => {
  const herd: Dog[] = [
    { id: '1', name: 'A', sex: 'M', sireId: '2' },
    { id: '2', name: 'B', sex: 'M' },
    { id: '3', name: 'C', sex: 'F' },
  ]
  it('round-trips, and can hold one dog with its ancestors', () => {
    const b = parseBackup(JSON.stringify(makeBackup(herd, { '1': 'x', '3': 'y' }, '1')))
    expect(b.dogs.map((d) => d.id)).toEqual(['1', '2'])
    expect(b.photos).toEqual({ '1': 'x' })
    expect(mergeBackup([], b).dogs).toEqual(herd.slice(0, 2))
  })
  it('recognises the same dog entered by another breeder', () => {
    const r = mergeBackup([{ id: 'z', name: 'b', sex: 'M' }], makeBackup(herd, {}))
    expect(r.dogs).toHaveLength(3)
    expect(r.dogs.find((d) => d.id === '1')!.sireId).toBe('z')
  })
  it('rejects foreign files', () => {
    expect(() => parseBackup('{}')).toThrow()
    expect(() => parseBackup('nope')).toThrow(/illisible/)
  })
})
