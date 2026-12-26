import { describe, expect, it } from 'vitest'
import { analyse, canBeParent, PedigreeLoopError } from './genetics'
import type { Dog, DogMap } from './types'

/** "child: sire dam" lines; unknown parents are written "-". */
function herd(text: string): DogMap {
  const m: DogMap = new Map()
  const add = (id: string) => {
    if (id !== '-' && !m.has(id)) m.set(id, { id, name: id, sex: 'M' })
  }
  for (const line of text.trim().split('\n')) {
    const [c, p] = line.split(':').map((x) => x.trim())
    const [s, d] = p.split(/\s+/)
    ;[c, s, d].forEach(add)
    Object.assign(m.get(c) as Dog, { sireId: s === '-' ? undefined : s, damId: d === '-' ? undefined : d })
  }
  return m
}

/** Independent check: Wright's paths, enumerated one by one. */
function wright(dogs: DogMap, sire: string, dam: string, depth: number): number {
  const paths = (id: string, left: number): string[][] => {
    const d = dogs.get(id)!
    const out = [[id]]
    if (left > 1) for (const p of [d.sireId, d.damId]) if (p) for (const q of paths(p, left - 1)) out.push([id, ...q])
    return out
  }
  let f = 0
  const right = paths(dam, depth)
  for (const a of paths(sire, depth)) {
    const end = a.at(-1)!
    for (const b of right) {
      if (b.at(-1) !== end || b.slice(0, -1).some((x) => a.includes(x))) continue
      const e = dogs.get(end)!
      const own = e.sireId && e.damId ? wright(dogs, e.sireId, e.damId, depth) : 0
      f += 0.5 ** (a.length + b.length - 1) * (1 + own)
    }
  }
  return f
}

describe('coefficient of inbreeding', () => {
  it.each([
    ['full siblings', 'x: a b\ny: a b', 0.25],
    ['half siblings', 'x: a b\ny: a c', 0.125],
    ['father x daughter', 'y: x b', 0.25],
    ['first cousins', 'p: a b\nq: a b\nx: p m\ny: q n', 0.0625],
    ['unrelated', 'x: a b\ny: c d', 0],
  ])('%s', (_n, text, expected) => {
    expect(analyse(herd(text), 'x', 'y', 5).coi).toBeCloseTo(expected, 12)
  })

  it('takes an inbred common ancestor into account', () => {
    const dogs = herd('s: g h\nt: g h\na: s t\nx: a m\ny: a n')
    const r = analyse(dogs, 'x', 'y', 5)
    expect(r.coi).toBeCloseTo(0.125 * 1.25, 12)
    expect(r.common[0]).toMatchObject({ id: 'a', count: 2, coi: 0.25 })
  })

  it('credits the closest common ancestor, not the ones behind it', () => {
    const r = analyse(herd('a: g h\nx: a m\ny: a n'), 'x', 'y', 5)
    expect(r.common.find((c) => c.id === 'a')!.contribution).toBeCloseTo(0.125, 12)
    expect(r.common.find((c) => c.id === 'g')!).toMatchObject({ contribution: 0, count: 2 })
  })

  it('ignores ancestors beyond the chosen depth', () => {
    const chain = (p: string) => Array.from({ length: 5 }, (_, i) => `${p}${i}: ${i === 4 ? 'z' : p + (i + 1)} -`).join('\n')
    const dogs = herd(`${chain('x')}\n${chain('y')}`)
    expect(analyse(dogs, 'x0', 'y0', 5).coi).toBe(0)
    const ten = analyse(dogs, 'x0', 'y0', 10)
    expect(ten.coi).toBeCloseTo(0.5 ** 11, 12)
    expect(ten.common[0].sireGens[6]).toBe(1)
  })

  it('counts every position and the missing ancestors', () => {
    const r = analyse(herd('x: a b\ny: a c\nb: a d'), 'x', 'y', 5)
    expect(r.common[0]).toMatchObject({ id: 'a', count: 3 })
    expect(r.known).toBe(8)
    expect(r.total).toBe(62)
    expect(analyse(new Map(), undefined, undefined, 10).total).toBe(2046)
  })

  it('matches enumerated Wright paths on random pedigrees, and shares add up', () => {
    let seed = 7
    const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n
    for (let run = 0; run < 150; run++) {
      const dogs: DogMap = new Map()
      for (let i = 0; i < 14; i++) {
        const dog: Dog = { id: `${i}`, name: `${i}`, sex: i % 2 ? 'F' : 'M' }
        if (i > 3 && rnd(8)) dog.sireId = `${2 * rnd(Math.floor(i / 2))}`
        if (i > 3 && rnd(8)) dog.damId = `${2 * rnd(Math.floor(i / 2)) + 1}`
        dogs.set(dog.id, dog)
      }
      const r = analyse(dogs, '12', '13', 20)
      expect(r.coi).toBeCloseTo(wright(dogs, '12', '13', 20), 10)
      expect(r.common.reduce((s, c) => s + c.contribution, 0)).toBeCloseTo(r.coi, 10)
    }
  })

  it('handles a full 10-generation pedigree quickly', () => {
    const dogs: DogMap = new Map()
    const make = (gen: number, key: string): string => {
      const d: Dog = { id: key, name: key, sex: 'M' }
      dogs.set(key, d)
      if (gen < 10) (d.sireId = make(gen + 1, key + 's')), (d.damId = make(gen + 1, key + 'd'))
      return key
    }
    make(1, 'S')
    make(1, 'D')
    const t = performance.now()
    const r = analyse(dogs, 'S', 'D', 10)
    expect(r.known).toBe(2046)
    expect(performance.now() - t).toBeLessThan(2000)
  })

  it('refuses loops', () => {
    const dogs = herd('x: a b\na: c d')
    expect(canBeParent(dogs, 'c', 'x')).toBe(false)
    expect(canBeParent(dogs, 'x', 'c')).toBe(true)
    dogs.get('c')!.sireId = 'x'
    expect(() => analyse(dogs, 'x', undefined, 5)).toThrow(PedigreeLoopError)
  })
})
