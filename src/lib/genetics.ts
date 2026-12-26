import type { Dog, DogMap } from './types'

export interface CommonAncestor {
  id: string
  /** Positions in the puppies' pedigree, per side. Index = generation (1 = parents). */
  sireGens: number[]
  damGens: number[]
  count: number
  /** Share of the COI brought directly by this ancestor (sums to the COI). 0 = only reached through a closer common ancestor. */
  contribution: number
  /** The ancestor's own COI within the same pedigree. */
  coi: number
}

export interface Analysis {
  generations: number
  coi: number
  common: CommonAncestor[]
  /** Filled positions, out of `total`, in the puppies' pedigree. */
  known: number
  total: number
  distinct: number
  /** Known positions per generation, index 0 = parents. */
  knownByGen: number[]
}

export class PedigreeLoopError extends Error {}

/**
 * Every dog found within `generations` of the puppies (parents = generation 1),
 * oldest first. Dogs whose closest position is the last generation are founders.
 */
function collect(dogs: DogMap, parents: (string | undefined)[], generations: number) {
  const minGen = new Map<string, number>()
  let level = new Set(parents.filter((p): p is string => !!p && dogs.has(p)))
  for (let g = 1; g <= generations && level.size; g++) {
    const next = new Set<string>()
    for (const id of level) {
      if (minGen.has(id)) continue
      minGen.set(id, g)
      const d = dogs.get(id)!
      for (const p of [d.sireId, d.damId]) if (p && dogs.has(p)) next.add(p)
    }
    level = next
  }
  const parentsOf = (id: string): [string | undefined, string | undefined] => {
    if (minGen.get(id)! >= generations) return [undefined, undefined]
    const d = dogs.get(id)!
    const keep = (p?: string) => (p && minGen.has(p) ? p : undefined)
    return [keep(d.sireId), keep(d.damId)]
  }
  const order: string[] = []
  const state = new Map<string, 1 | 2>()
  const visit = (id: string) => {
    if (state.get(id) === 2) return
    if (state.get(id) === 1) throw new PedigreeLoopError(dogs.get(id)!.name)
    state.set(id, 1)
    for (const p of parentsOf(id)) if (p) visit(p)
    state.set(id, 2)
    order.push(id)
  }
  for (const id of minGen.keys()) visit(id)
  return { order, parentsOf }
}

/** How many times each ancestor stands at each generation, on one side. */
function positions(dogs: DogMap, root: string | undefined, generations: number) {
  const out = new Map<string, number[]>()
  let level = new Map<string, number>()
  if (root && dogs.has(root)) level.set(root, 1)
  for (let g = 1; g <= generations; g++) {
    const next = new Map<string, number>()
    for (const [id, n] of level) {
      let row = out.get(id)
      if (!row) out.set(id, (row = new Array(generations + 1).fill(0)))
      row[g] += n
      const d = dogs.get(id)!
      for (const p of [d.sireId, d.damId]) if (p && dogs.has(p)) next.set(p, (next.get(p) ?? 0) + n)
    }
    level = next
  }
  return out
}

const sum = (a: number[]) => a.reduce((s, x) => s + x, 0)

/**
 * Wright's coefficient of inbreeding of the puppies of sire x dam, on the
 * pedigree cut at `generations`, split between the common ancestors.
 *
 * Kinship is computed exactly (tabular method), so inbred ancestors are
 * accounted for. The split walks the same recursion backwards: it always
 * replaces the younger dog of a pair by its parents, and stops when both sides
 * reach the same dog. That is Wright's path formula, grouped by ancestor.
 */
export function analyse(
  dogs: DogMap,
  sireId: string | undefined,
  damId: string | undefined,
  generations: number,
): Analysis {
  const { order, parentsOf } = collect(dogs, [sireId, damId], generations)
  const n = order.length
  const index = new Map(order.map((id, i) => [id, i]))
  const s = new Int32Array(n).fill(-1)
  const d = new Int32Array(n).fill(-1)
  order.forEach((id, i) => {
    const [ps, pd] = parentsOf(id)
    if (ps) s[i] = index.get(ps)!
    if (pd) d[i] = index.get(pd)!
  })

  const at = (i: number, j: number) => (i >= j ? i * n + j : j * n + i)
  const K = new Float64Array(n * n)
  const own = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < i; j++) {
      K[i * n + j] = ((s[i] >= 0 ? K[at(s[i], j)] : 0) + (d[i] >= 0 ? K[at(d[i], j)] : 0)) / 2
    }
    own[i] = s[i] >= 0 && d[i] >= 0 ? K[at(s[i], d[i])] : 0
    K[i * n + i] = (1 + own[i]) / 2
  }

  const si = sireId !== undefined ? index.get(sireId) : undefined
  const di = damId !== undefined ? index.get(damId) : undefined
  const share = new Float64Array(n)
  let coi = 0
  if (si !== undefined && di !== undefined) {
    coi = K[at(si, di)]
    const W = new Float64Array(n * n)
    W[at(si, di)] = 1
    for (let i = n - 1; i >= 0; i--) {
      share[i] = (W[i * n + i] * (1 + own[i])) / 2
      for (let j = 0; j < i; j++) {
        const w = W[i * n + j]
        if (!w) continue
        if (s[i] >= 0) W[at(s[i], j)] += w / 2
        if (d[i] >= 0) W[at(d[i], j)] += w / 2
      }
    }
  }

  const a = positions(dogs, sireId, generations)
  const b = positions(dogs, damId, generations)
  const common: CommonAncestor[] = []
  for (const [id, sireGens] of a) {
    const damGens = b.get(id)
    if (!damGens) continue
    const i = index.get(id)!
    common.push({
      id,
      sireGens,
      damGens,
      count: sum(sireGens) + sum(damGens),
      contribution: share[i],
      coi: own[i],
    })
  }
  common.sort((x, y) => y.contribution - x.contribution || y.count - x.count)

  const knownByGen = Array.from({ length: generations }, (_, g) => {
    let k = 0
    for (const row of a.values()) k += row[g + 1]
    for (const row of b.values()) k += row[g + 1]
    return k
  })
  return {
    generations,
    coi,
    common,
    known: sum(knownByGen),
    total: 2 ** (generations + 1) - 2,
    distinct: new Set([...a.keys(), ...b.keys()]).size,
    knownByGen,
  }
}

export function ancestorsOf(dogs: DogMap, id: string): Set<string> {
  const seen = new Set<string>()
  const stack = [id]
  while (stack.length) {
    const d = dogs.get(stack.pop()!)
    for (const p of [d?.sireId, d?.damId]) if (p && dogs.has(p) && !seen.has(p)) seen.add(p), stack.push(p)
  }
  return seen
}

/** A dog can't be its own ancestor. */
export function canBeParent(dogs: DogMap, childId: string, parentId: string) {
  return childId !== parentId && !ancestorsOf(dogs, parentId).has(childId)
}

/** Close relationship in breeder's words, or undefined. */
export function relationship(sire: Dog, dam: Dog): string | undefined {
  if (dam.sireId === sire.id) return 'père et fille'
  if (sire.damId === dam.id) return 'mère et fils'
  const sameSire = !!sire.sireId && sire.sireId === dam.sireId
  const sameDam = !!sire.damId && sire.damId === dam.damId
  if (sameSire && sameDam) return 'frère et sœur'
  if (sameSire || sameDam) return 'demi-frère et demi-sœur'
  return undefined
}
