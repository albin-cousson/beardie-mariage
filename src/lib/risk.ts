import type { Analysis } from './genetics'

export type Level = 0 | 1 | 2 | 3

/**
 * Bearded Collie COI distribution computed from the BeaCon Open Health Registry
 * list of April 2016 (2,704 dogs). Aggregates only.
 */
export const BREED = {
  5: { median: 0.04, p75: 0.088, p90: 0.138 },
  10: { median: 0.225, p75: 0.275, p90: 0.319 },
} as const

/** Wright's reference matings between otherwise unrelated dogs. */
export const REFERENCE = { cousins: 0.0625, halfSiblings: 0.125, siblings: 0.25 }

export function levelFor(coi: number, generations: number): Level {
  if (coi >= REFERENCE.siblings && generations <= 5) return 3
  if (generations <= 5) return coi >= REFERENCE.halfSiblings ? 2 : coi >= REFERENCE.cousins ? 1 : 0
  // Over 10 generations nearly every Beardie exceeds 12.5 %: read it against the breed.
  if (coi >= 0.4) return 3
  return coi >= BREED[10].p90 ? 2 : coi >= BREED[10].median ? 1 : 0
}

export interface Verdict {
  level: Level
  /** Too many missing ancestors to call the mating safe. */
  uncertain: boolean
  title: string
  text: string
}

/** Share of known positions under which a low COI proves nothing. */
export const isIncomplete = (a: Analysis) => a.known / a.total < (a.generations <= 5 ? 0.9 : 0.6)

export function verdict(five: Analysis, ten: Analysis): Verdict {
  const level = Math.max(levelFor(five.coi, 5), levelFor(ten.coi, 10)) as Level
  const uncertain = isIncomplete(five) || isIncomplete(ten)
  if (level === 3)
    return { level, uncertain, title: 'Mariage à éviter', text: 'La parenté est aussi forte qu’entre un frère et une sœur, ou plus. Le risque de maladies récessives, de petites portées et de mortalité des chiots est très élevé.' }
  if (level === 2)
    return { level, uncertain, title: 'Mariage trop serré', text: 'Le taux atteint celui de demi-frères et sœurs, ou dépasse celui de 9 Beardies sur 10. Cherchez un autre partenaire.' }
  if (level === 1)
    return { level, uncertain, title: 'Prudence', text: 'La parenté n’est pas négligeable pour la race. Comparez avec un autre partenaire avant de décider.' }
  if (uncertain)
    return { level, uncertain, title: 'Impossible de conclure', text: 'Trop d’ancêtres manquent. Le taux réel peut être bien plus élevé : complétez l’arbre avant de décider.' }
  return { level, uncertain, title: 'Parenté faible', text: 'Le taux reste sous les repères sur 5 générations et sous la médiane de la race sur 10. Les tests de santé restent indispensables.' }
}
