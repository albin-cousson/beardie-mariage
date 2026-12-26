const pct = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1 })
const fine = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumSignificantDigits: 2 })
export const percent = (x: number) => (x > 0 && x < 0.0095 ? fine.format(x) : pct.format(x))
/** Exact reference values, such as 6,25 %. */
export const exact = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 2 }).format
export const plural = (n: number, one: string, many: string) => `${count(n)} ${n > 1 ? many : one}`
export const count = (n: number) => n.toLocaleString('fr-FR')

export function date(s?: string) {
  if (!s) return ''
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : s
}

/** [0,1,0,2] -> "2, 4 ×2" : generations where the ancestor stands. */
export const gens = (row: number[]) =>
  row.flatMap((n, g) => (n ? [n > 1 ? `${g} (×${n})` : `${g}`] : [])).join(', ')
