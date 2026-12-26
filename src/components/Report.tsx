import { AlertTriangle, Ban, CircleHelp, Network, ShieldCheck, TriangleAlert } from 'lucide-react'
import { useMemo, useState } from 'react'
import { count, exact, gens, percent, plural } from '../lib/format'
import { analyse, relationship, type Analysis } from '../lib/genetics'
import type { Pair } from '../lib/hooks'
import { BREED, isIncomplete, levelFor, REFERENCE, verdict } from '../lib/risk'
import type { DogMap } from '../lib/types'
import { openTree } from './Tree'
import { Depth } from './ui'

const ICONS = [ShieldCheck, TriangleAlert, AlertTriangle, Ban]
const WORDS = {
  5: ['Faible', 'À surveiller', 'Élevé', 'Très élevé'],
  // Never "low" in green here: the breed itself is highly inbred over 10 generations.
  10: ['Sous la médiane de la race', 'Au-dessus de la médiane', 'Parmi les 10 % les plus élevés', 'Très élevé'],
}
const tone = (a: Analysis) => {
  const l = levelFor(a.coi, a.generations)
  return l === 0 && a.generations > 5 ? 'plain' : `l${l}`
}

const TICKS = {
  5: [[REFERENCE.cousins, 'Cousins germains'], [REFERENCE.halfSiblings, 'Demi-frère et sœur'], [REFERENCE.siblings, 'Frère et sœur']],
  10: [[BREED[10].median, 'Médiane de la race'], [BREED[10].p90, '9 Beardies sur 10 sont en dessous']],
} as const

function Scale({ a }: { a: Analysis }) {
  const depth = a.generations as 5 | 10
  const max = Math.max(depth === 5 ? 0.3 : 0.45, a.coi * 1.1)
  const at = (x: number) => `${(x / max) * 100}%`
  return (
    <div className="scale">
      <div className="track" aria-hidden>
        <span className={`fill ${tone(a)}`} style={{ width: at(a.coi) }} />
        {TICKS[depth].map(([x]) => <i key={x} style={{ left: at(x) }} />)}
      </div>
      <ul>
        {TICKS[depth].map(([x, label]) => (
          <li key={x} className={a.coi >= x ? 'passed' : ''}>
            <span>{label}</span> <b>{exact(x)}</b>
            <small>{a.coi >= x ? 'atteint' : 'non atteint'}</small>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function useAnalyses(dogs: DogMap, { sireId, damId }: Pair) {
  return useMemo(() => {
    try {
      return { five: analyse(dogs, sireId, damId, 5), ten: analyse(dogs, sireId, damId, 10) }
    } catch (e) {
      return { error: `Boucle dans la généalogie : ${(e as Error).message} est son propre ancêtre. Corrigez ses parents.` }
    }
  }, [dogs, sireId, damId])
}

/** COI, common ancestors and link to the tree, for a simulated litter or an existing dog. */
export function Report({ dogs, pair, childId }: { dogs: DogMap; pair: Pair; childId?: string }) {
  const [depth, setDepth] = useState(5)
  const [all, setAll] = useState(false)
  const r = useAnalyses(dogs, pair)
  if ('error' in r) return <p className="notice" role="alert">{r.error}</p>
  const { five, ten } = r as { five: Analysis; ten: Analysis }
  const a = depth === 5 ? five : ten
  const v = verdict(five, ten)
  const Icon = v.level === 0 && v.uncertain ? CircleHelp : ICONS[v.level]
  const sire = dogs.get(pair.sireId ?? '')
  const dam = dogs.get(pair.damId ?? '')
  const kin = sire && dam && relationship(sire, dam)
  const direct = a.common.filter((c) => c.contribution > 0)
  const behind = a.common.length - direct.length
  const shown = all ? a.common : direct.slice(0, 8)
  const filled = a.known / a.total

  return (
    <>
      {!childId && (
        <section className={`verdict l${v.level} ${v.level === 0 && v.uncertain ? 'unsure' : ''}`} aria-live="polite">
          <Icon aria-hidden />
          <div>
            <h2>{v.title}</h2>
            {kin && <p><b>Les deux chiens sont {kin}.</b></p>}
            <p>{v.text}</p>
          </div>
        </section>
      )}
      <section className="panel">
        <h2>{childId ? 'Consanguinité' : 'Consanguinité des chiots'}</h2>
        <div className="figures">
          {[five, ten].map((x) => (
            <button key={x.generations} type="button" aria-pressed={x === a} onClick={() => setDepth(x.generations)}>
              <span>{x.generations} générations</span>
              <strong>{percent(x.coi)}</strong>
              {levelFor(x.coi, x.generations) === 0 && isIncomplete(x)
                ? <em className="muted">Arbre incomplet</em>
                : <em className={tone(x)}>{WORDS[x.generations as 5 | 10][levelFor(x.coi, x.generations)]}</em>}
            </button>
          ))}
        </div>
        <Scale a={a} />
        <p className={filled < 0.9 ? 'notice' : 'muted'}>
          {plural(a.known, 'ancêtre connu', 'ancêtres connus')} sur {count(a.total)} ({percent(filled)}), soit {plural(a.distinct, 'chien différent', 'chiens différents')}.
          {filled < 1 && ' Chaque ancêtre manquant peut cacher une parenté : le taux affiché est un minimum.'}
        </p>
      </section>

      <section className="panel">
        <h2>Ancêtres communs sur {depth} générations</h2>
        {!a.common.length && <p className="muted">Aucun ancêtre commun parmi les ancêtres connus.</p>}
        {!!a.common.length && (
          <ol className="commons">
            {shown.map((c) => {
              const mark = direct.indexOf(c) + 1
              return (
                <li key={c.id}>
                  <i className={mark ? `mark m${mark <= 6 ? mark : 'x'}` : 'mark none'}>{mark || ''}</i>
                  <div>
                    <a href={`#/chien/${c.id}`}>{dogs.get(c.id)?.name}</a>
                    <p>Côté père, génération {gens(c.sireGens)}. Côté mère, génération {gens(c.damGens)}.</p>
                    {mark ? <p>Apporte <b>{percent(c.contribution)}</b> du taux.</p> : <p>Déjà compté par un ancêtre plus proche.</p>}
                  </div>
                  <strong>{c.count}<small> fois</small></strong>
                </li>
              )
            })}
          </ol>
        )}
        {a.common.length > (all ? 0 : shown.length) && (
          <button type="button" className="button" onClick={() => setAll(!all)}>
            {all ? 'Réduire la liste' : `Voir les ${a.common.length} ancêtres communs`}
          </button>
        )}
        {!all && behind > 0 && <p className="muted">{plural(behind, 'autre apparaît', 'autres apparaissent')} des deux côtés, mais derrière un ancêtre commun plus proche.</p>}
      </section>

      <section className="panel">
        <h2>Arbre généalogique</h2>
        <Depth value={depth} onChange={setDepth} />
        <button type="button" className="button primary" onClick={() => openTree(childId, depth)}>
          <Network aria-hidden /> Ouvrir l’arbre sur {depth} générations
        </button>
      </section>
    </>
  )
}
