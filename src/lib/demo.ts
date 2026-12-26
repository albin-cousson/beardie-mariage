import type { Dog } from './types'

const NAMES = 'Aster Brume Cadence Dune Écume Fjord Galet Harpe Iris Jonque Kelpie Lande Mistral Nacre Orage Perle Quartz Rafale Sable Tempo Ulysse Vague Whisky Xénon Yuzu Zéphyr'.split(' ')
const KENNELS = ['de la Lande Fictive', 'du Vallon Imaginaire', 'des Brumes d’Exemple', 'du Phare Inventé']
const COLORS = ['noir et blanc', 'bleu et blanc', 'brun et blanc', 'fauve et blanc']

/** Fictional herd: 11 generations bred within a small population, to show the calculation at both depths. */
export function demoDogs(): Dog[] {
  let seed = 20260
  const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n
  const dogs: Dog[] = []
  const used = new Set<string>()
  const pick = () => {
    for (;;) {
      const name = `${NAMES[rnd(NAMES.length)]} ${KENNELS[rnd(KENNELS.length)]}`
      const unique = used.has(name) ? `${name} ${['II', 'III', 'IV', 'V', 'VI', 'VII'][rnd(6)]}` : name
      if (!used.has(unique)) return used.add(unique), unique
    }
  }
  const GENS = 11
  const SIZE = 30
  for (let g = 0; g < GENS; g++) {
    for (let i = 0; i < SIZE; i++) {
      const parent = (sex: number) => `demo-${g - 1}-${2 * rnd(SIZE / 2) + sex}`
      dogs.push({
        id: `demo-${g}-${i}`,
        name: pick(),
        sex: i % 2 ? 'F' : 'M',
        ...(g ? { sireId: parent(0), damId: parent(1) } : {}),
        birth: `${1992 + g * 3}-0${1 + rnd(9)}-1${rnd(10)}`,
        color: COLORS[rnd(COLORS.length)],
        demo: true,
      })
    }
  }
  const last = (i: number) => dogs[(GENS - 1) * SIZE + i]
  Object.assign(last(0), {
    height: '55 cm', titles: 'Exemple de titre', cotation: '2', hips: 'A', eyes: 'Indemne',
    breeder: 'Élevage fictif', owner: 'Élevage fictif', country: 'France', temperament: 'Joyeux, stable',
    notes: 'Chien inventé pour la démonstration.',
  })
  Object.assign(last(1), {
    height: '52 cm', cotation: '1', hips: 'B', eyes: 'Indemne', breeder: 'Élevage fictif', country: 'France',
    notes: 'Chienne inventée pour la démonstration.', sireId: last(0).sireId,
    damId: dogs.find((d) => d.id.startsWith(`demo-${GENS - 2}-`) && d.sex === 'F' && d.id !== last(0).damId)!.id,
  })
  return dogs
}

export const DEMO_PAIR = { sireId: 'demo-10-0', damId: 'demo-10-1' }
