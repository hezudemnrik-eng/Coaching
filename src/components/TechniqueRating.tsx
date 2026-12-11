import { haptic } from '../lib/feedback'
import { TECHNIQUE_LABELS } from '../lib/logLook'


/** Eigene Technik-Bewertung 1-5; erneutes Antippen des gewählten Werts nimmt sie zurück. */
export default function TechniqueRating({
  value,
  previous,
  onChange,
  size = 'sm',
}: {
  value?: number
  previous?: number
  onChange: (n: number | undefined) => void
  size?: 'sm' | 'lg'
}) {
  const dot = size === 'lg' ? 'h-10 flex-1 text-sm' : 'h-7 w-7 text-[11px]'
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2 text-[11px] text-muted">
        <span>
          Technik{value ? `: ${TECHNIQUE_LABELS[value]}` : ''}
        </span>
        {previous !== undefined && <span>letztes Mal {previous}/5</span>}
      </div>
      <div className="flex gap-1" role="radiogroup" aria-label="Technik bewerten">
        {[1, 2, 3, 4, 5].map((n) => {
          const active = value !== undefined && n <= value
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={value === n}
              aria-label={`${n} von 5 – ${TECHNIQUE_LABELS[n]}`}
              onClick={() => {
                haptic('tap')
                onChange(value === n ? undefined : n)
              }}
              className={`grid place-items-center rounded-full border font-semibold tabular-nums transition active:scale-90 ${dot} ${
                active ? 'border-accent bg-accent text-accent-fg' : 'border-border bg-surface-2 text-muted'
              }`}
            >
              {n}
            </button>
          )
        })}
      </div>
    </div>
  )
}
