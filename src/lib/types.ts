export type Sex = 'M' | 'F'

export interface Dog {
  id: string
  name: string
  sex: Sex
  sireId?: string
  damId?: string
  birth?: string
  death?: string
  reg?: string
  chip?: string
  color?: string
  height?: string
  titles?: string
  cotation?: string
  breeder?: string
  owner?: string
  country?: string
  hips?: string
  eyes?: string
  dna?: string
  genomicCoi?: string
  health?: string
  temperament?: string
  url?: string
  notes?: string
  demo?: boolean
}

export type DogMap = Map<string, Dog>
