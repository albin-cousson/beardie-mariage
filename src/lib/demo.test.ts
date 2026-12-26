import { expect, it } from 'vitest'
import { analyse } from './genetics'
import { DEMO_PAIR, demoDogs } from './demo'

it('demo mating shows a tight pairing, worse over 10 generations', () => {
  const dogs = new Map(demoDogs().map((d) => [d.id, d]))
  const [a, b] = [5, 10].map((g) => analyse(dogs, DEMO_PAIR.sireId, DEMO_PAIR.damId, g))
  expect(a.coi).toBeGreaterThan(0.125)
  expect(b.coi).toBeGreaterThan(a.coi)
})
