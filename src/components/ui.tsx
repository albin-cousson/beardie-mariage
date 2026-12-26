import { Dog as DogIcon } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { usePhoto } from '../lib/hooks'
import type { Dog } from '../lib/types'

export function Photo({ dog, className = '' }: { dog?: Dog; className?: string }) {
  const url = usePhoto(dog?.id)
  return (
    <span className={`photo ${className}`}>
      {url ? <img src={url} alt={`Photo de ${dog?.name}`} /> : <DogIcon aria-hidden strokeWidth={1.25} />}
    </span>
  )
}

export function Depth({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="segmented" role="group" aria-label="Nombre de générations">
      {[5, 10].map((n) => (
        <button key={n} type="button" aria-pressed={value === n} onClick={() => onChange(n)}>
          {n} générations
        </button>
      ))}
    </div>
  )
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
  }, [])
  return (
    <dialog ref={ref} className="sheet" aria-label={title} onClose={onClose} onClick={(e) => e.target === ref.current && ref.current.close()}>
      <div className="sheet-in">
        <header>
          <h2>{title}</h2>
          <button type="button" className="quiet" onClick={() => ref.current?.close()}>Fermer</button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
