import { useEffect, useState } from 'react'
import Sheet from './Sheet'
import { Button } from './ui'
import { useUnits } from '../lib/units'
import type { PlanChange } from '../lib/planSync'

/**
 * Nach „Training beenden“: Das Log weicht vom Trainingstag ab - welche Änderungen sollen in
 * den Plan übernommen werden? Entfernen ist vorsichtshalber nicht vorausgewählt (übersprungen
 * heißt nicht unbedingt gestrichen).
 */
export default function PlanUpdateSheet({
  open,
  planName,
  changes,
  exerciseName,
  onApply,
  onSkip,
}: {
  open: boolean
  planName: string
  changes: PlanChange[]
  exerciseName: (id: string) => string
  onApply: (selected: PlanChange[]) => void
  onSkip: () => void
}) {
  const units = useUnits()
  const [selected, setSelected] = useState<Set<string>>(new Set())
  useEffect(() => {
    if (open) setSelected(new Set(changes.filter((c) => c.kind !== 'remove').map((c) => c.key)))
  }, [open, changes])

  const w = (kg?: number) => (kg === undefined ? '–' : units.format(kg, 'weight'))

  function describe(c: PlanChange): { title: string; detail: string } {
    switch (c.kind) {
      case 'add':
        return {
          title: `${exerciseName(c.exerciseId)} hinzufügen`,
          detail: `${c.warmupSets ? `${c.warmupSets} Aufw. + ` : ''}${c.sets} × ${c.reps}${c.targetWeightKg !== undefined ? ` · ${w(c.targetWeightKg)}` : ''}`,
        }
      case 'remove':
        return { title: `${exerciseName(c.exerciseId)} entfernen`, detail: 'Im Training nicht gemacht' }
      case 'order':
        return { title: 'Reihenfolge übernehmen', detail: 'So wie heute trainiert' }
      case 'update': {
        const parts: string[] = []
        if (c.patch.sets !== undefined) parts.push(`Sätze ${c.before.sets} → ${c.patch.sets}`)
        if (c.patch.warmupSets !== undefined) parts.push(`Aufwärmen ${c.before.warmupSets} → ${c.patch.warmupSets}`)
        if (c.patch.reps !== undefined) parts.push(`Wdh. ${c.before.reps} → ${c.patch.reps}`)
        if (c.patch.targetWeightKg !== undefined) parts.push(`Gewicht ${w(c.before.targetWeightKg)} → ${w(c.patch.targetWeightKg)}`)
        return { title: exerciseName(c.exerciseId), detail: parts.join(' · ') }
      }
    }
  }

  function toggle(key: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  return (
    <Sheet
      open={open}
      title="Plan aktualisieren?"
      onClose={onSkip}
      footer={
        <>
          <Button variant="primary" disabled={selected.size === 0} onClick={() => onApply(changes.filter((c) => selected.has(c.key)))}>
            {selected.size === changes.length ? 'Plan aktualisieren' : `${selected.size} Änderung${selected.size === 1 ? '' : 'en'} übernehmen`}
          </Button>
          <Button variant="ghost" onClick={onSkip}>
            Plan so lassen
          </Button>
        </>
      }
    >
      <p className="text-sm text-muted">
        Dein Training wich vom Trainingstag <span className="font-medium text-fg">{planName}</span> ab. Welche Änderungen sollen in den Plan?
      </p>
      <div className="flex flex-col gap-2">
        {changes.map((c) => {
          const { title, detail } = describe(c)
          return (
            <label key={c.key} className="flex items-start gap-3 rounded-xl border border-border bg-surface-2 px-3 py-2">
              <input type="checkbox" checked={selected.has(c.key)} onChange={() => toggle(c.key)} className="mt-0.5 h-4 w-4 accent-accent" />
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-medium text-fg">{title}</span>
                <span className="text-xs text-muted">{detail}</span>
              </span>
            </label>
          )
        })}
      </div>
    </Sheet>
  )
}
