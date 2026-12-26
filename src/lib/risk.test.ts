import { expect, it } from 'vitest'
import type { Analysis } from './genetics'
import { verdict } from './risk'

const a = (generations: number, coi: number, filled = 1): Analysis => {
  const total = 2 ** (generations + 1) - 2
  return { generations, coi, common: [], known: Math.round(total * filled), total, distinct: 0, knownByGen: [] }
}
it.each([
  ['low on a full tree', a(5, 0.02), a(10, 0.15), 0, false],
  ['low but incomplete: never reassuring', a(5, 0, 0.1), a(10, 0, 0.01), 0, true],
  ['cousins', a(5, 0.0625), a(10, 0.1), 1, false],
  ['half siblings', a(5, 0.125), a(10, 0.2), 2, false],
  ['siblings', a(5, 0.25), a(10, 0.25), 3, false],
  ['only visible over 10 generations', a(5, 0.03), a(10, 0.33), 2, false],
])('%s', (_n, five, ten, level, uncertain) => {
  const v = verdict(five, ten)
  expect(v).toMatchObject({ level, uncertain })
  if (level === 0) expect(v.title).toBe(uncertain ? 'Impossible de conclure' : 'Parenté faible')
})
