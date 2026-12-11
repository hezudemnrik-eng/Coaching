import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronLeft, ChevronRight, CircleCheck, X } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { getLastExercisePerformance } from '../db/queries'
import { haptic } from '../lib/feedback'
import { usePrefs } from '../lib/prefs'
import { useUnits } from '../lib/units'
import { smartWeightStep } from '../lib/weightStep'
import type { Exercise, TrainingPlanExercise, WorkoutSet } from '../models/types'
import RestTimer from './RestTimer'
import TechniqueRating from './TechniqueRating'
import { Button, Stepper } from './ui'
import { trackedDeviceFields } from '../lib/logLook'

/**
 * Fokus-Modus: eine Übung bildschirmfüllend, der nächste offene Satz mit großen Knöpfen.
 * Wischen oder Pfeile wechseln die Übung; nach dem letzten Satz einer Übung geht es von selbst
 * zur nächsten offenen weiter.
 */
export default function FocusMode({
  open,
  rows,
  athleteId,
  date,
  exerciseMap,
  planExerciseByExerciseId,
  showTechnique,
  onSetCompleted,
  onClose,
}: {
  open: boolean
  rows: { id: string; exerciseId: string; technique?: number }[]
  athleteId: string
  date: string
  exerciseMap: Map<string, Exercise>
  planExerciseByExerciseId: Map<string, TrainingPlanExercise>
  showTechnique: boolean
  onSetCompleted: (restSeconds?: number) => void
  onClose: () => void
}) {
  const allSets = useLiveQuery(
    () => (rows.length ? db.workoutSets.where('workoutLogExerciseId').anyOf(rows.map((r) => r.id)).toArray() : []),
    [rows.map((r) => r.id).join(',')],
  )
  const setsOf = (rowId: string): WorkoutSet[] => (allSets ?? []).filter((s) => s.workoutLogExerciseId === rowId).sort((a, b) => a.setNumber - b.setNumber)

  const [index, setIndex] = useState(0)
  const [pickedSetId, setPickedSetId] = useState<string | null>(null)
  const initialized = useRef(false)

  // Beim Öffnen bei der ersten Übung mit offenen Sätzen beginnen.
  useEffect(() => {
    if (!open) {
      initialized.current = false
      return
    }
    if (initialized.current || !allSets) return
    initialized.current = true
    const first = rows.findIndex((r) => setsOf(r.id).some((s) => !s.done))
    setIndex(first === -1 ? 0 : first)
    setPickedSetId(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, allSets])

  const row = rows[Math.min(index, rows.length - 1)]
  const exercise = row ? exerciseMap.get(row.exerciseId) : undefined
  const planExercise = row ? planExerciseByExerciseId.get(row.exerciseId) : undefined
  const sets = row ? setsOf(row.id) : []
  const current = sets.find((s) => s.id === pickedSetId) ?? sets.find((s) => !s.done)
  const last = useLiveQuery(
    () => (row ? getLastExercisePerformance(athleteId, row.exerciseId, date) : undefined),
    [athleteId, row?.exerciseId, date],
  )
  const before = current ? last?.sets[sets.indexOf(current)] : undefined

  const prefs = usePrefs()
  const units = useUnits()
  const step = smartWeightStep(exercise?.name ?? '', [], exercise?.weightStepKg).step
  const displayStep = prefs.weightUnit === 'lbs' ? Math.max(2.5, Math.round((step * 2.20462) / 2.5) * 2.5) : step

  const touchX = useRef<number | null>(null)
  function go(dir: 1 | -1) {
    setIndex((i) => Math.max(0, Math.min(rows.length - 1, i + dir)))
    setPickedSetId(null)
    haptic('tap')
  }

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, onClose, rows.length])

  async function complete() {
    if (!current) return
    await db.workoutSets.update(current.id, { done: true })
    onSetCompleted(planExercise?.restSeconds ? (current.warmup ? 60 : planExercise.restSeconds) : undefined)
    setPickedSetId(null)
    const stillOpen = sets.filter((s) => !s.done && s.id !== current.id)
    if (stillOpen.length === 0) {
      // Übung fertig: zur nächsten mit offenen Sätzen (erst dahinter, dann davor suchen).
      const order = [...rows.slice(index + 1), ...rows.slice(0, index)]
      const next = order.find((r) => setsOf(r.id).some((s) => !s.done))
      if (next) window.setTimeout(() => setIndex(rows.indexOf(next)), 450)
    }
  }

  if (!open || !row) return null
  const allDone = (allSets ?? []).length > 0 && (allSets ?? []).every((s) => s.done)
  const devices = trackedDeviceFields(exercise).filter((f) => exercise?.[f.key] !== undefined)

  const meta = [
    exercise?.muscleGroup,
    planExercise ? `Plan ${planExercise.sets}×${planExercise.reps}` : undefined,
    ...devices.map((f) => `${f.label} ${exercise![f.key]!.toLocaleString('de-DE')}`),
  ].filter(Boolean)
  const rowDone = (rowId: string) => {
    const s = setsOf(rowId)
    return s.length > 0 && s.every((x) => x.done)
  }

  return createPortal(
    <div
      className="anim-page fixed inset-0 z-50 flex flex-col bg-bg"
      role="dialog"
      aria-modal="true"
      aria-label="Fokus-Modus"
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null) return
        const dx = e.changedTouches[0].clientX - touchX.current
        touchX.current = null
        if (Math.abs(dx) > 70) go(dx < 0 ? 1 : -1)
      }}
    >
      {/* Kopf: Schließen, Position und je Übung ein Fortschrittssegment. */}
      <div className="mx-auto flex w-full max-w-md flex-col gap-2.5 px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="grid grid-cols-[2.25rem_1fr_2.25rem] items-center">
          <button type="button" onClick={onClose} aria-label="Fokus-Modus schließen" className="grid h-9 w-9 place-items-center rounded-full bg-surface-2 text-muted transition active:scale-90">
            <X size={18} />
          </button>
          <span className="text-center text-xs font-medium uppercase tracking-wider text-muted">
            Übung {index + 1} von {rows.length}
          </span>
          <span />
        </div>
        <div className="flex gap-1">
          {rows.map((r, i) => (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                setIndex(i)
                setPickedSetId(null)
              }}
              aria-label={`Zu Übung ${i + 1}`}
              className={`h-1.5 flex-1 rounded-full transition-colors ${i === index ? 'bg-accent' : rowDone(r.id) ? 'bg-accent/45' : 'bg-border'}`}
            />
          ))}
        </div>
      </div>

      {/* Mitte: alles zentriert, bei wenig Inhalt auch senkrecht in der Mitte. */}
      <div className="flex-1 overflow-y-auto overscroll-contain">
        <div key={row.id} className="anim-page mx-auto flex min-h-full w-full max-w-md flex-col justify-center gap-5 px-4 py-6">
          <div className="flex flex-col items-center gap-2 text-center">
            {exercise?.imageDataUrl && <img src={exercise.imageDataUrl} alt="" className="h-20 w-20 rounded-2xl object-cover shadow-lg shadow-black/30" />}
            <h2 className="text-3xl font-bold leading-tight text-balance text-fg">{exercise?.name ?? 'Übung'}</h2>
            {meta.length > 0 && <p className="text-sm text-muted">{meta.join(' · ')}</p>}
            {exercise?.notes && <p className="max-w-xs rounded-xl bg-surface-2 px-3 py-1.5 text-xs text-muted">{exercise.notes}</p>}
          </div>

          {/* Satz-Punkte: Antippen wählt einen anderen Satz zum Bearbeiten. */}
          <div className="flex flex-wrap justify-center gap-2">
            {sets.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setPickedSetId(s.id)}
                aria-label={`${s.warmup ? 'Aufwärmsatz' : 'Satz'} ${s.setNumber}`}
                className={`grid h-10 w-10 place-items-center rounded-full border text-sm font-semibold tabular-nums transition active:scale-90 ${
                  s.done ? 'border-accent bg-accent text-accent-fg' : s.warmup ? 'border-dashed border-accent text-accent' : 'border-border bg-surface text-muted'
                } ${current?.id === s.id ? 'ring-2 ring-accent ring-offset-2 ring-offset-bg' : ''}`}
              >
                {s.done ? <Check size={16} strokeWidth={3} /> : s.warmup ? 'W' : s.setNumber}
              </button>
            ))}
          </div>

          {current ? (
            <div className="flex flex-col gap-5 rounded-3xl border border-border bg-surface p-5 shadow-xl shadow-black/30">
              <div className="flex flex-col items-center gap-0.5 text-center">
                <span className="text-lg font-semibold text-fg">
                  {current.warmup ? 'Aufwärmsatz' : `Satz ${current.setNumber} von ${sets.length}`}
                </span>
                <span className="text-xs text-muted">
                  {before
                    ? `Letztes Mal: ${before.reps ?? '–'} × ${before.weightKg !== undefined ? units.format(before.weightKg, 'weight') : '–'}`
                    : 'Noch kein Vergleich vom letzten Mal'}
                </span>
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-center text-[11px] font-medium uppercase tracking-wider text-muted">Wiederholungen</span>
                <Stepper
                  value={current.reps}
                  step={1}
                  decimals={0}
                  label="Wiederholungen"
                  inputClassName="text-4xl! font-bold h-16 tabular-nums"
                  onChange={(n) => db.workoutSets.update(current.id, { reps: n === undefined ? undefined : Math.round(n) })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-center text-[11px] font-medium uppercase tracking-wider text-muted">Gewicht ({units.label('weight')})</span>
                <Stepper
                  value={units.show(current.weightKg, 'weight', 1)}
                  step={displayStep}
                  label="Gewicht"
                  inputClassName="text-4xl! font-bold h-16 tabular-nums"
                  onChange={(n) => db.workoutSets.update(current.id, { weightKg: units.parse(n, 'weight') })}
                />
              </div>
              {current.done ? (
                <Button onClick={() => void db.workoutSets.update(current.id, { done: false })}>Wieder öffnen</Button>
              ) : (
                <Button variant="primary" className="rounded-2xl! py-4 text-base font-semibold" onClick={() => void complete()}>
                  <Check size={18} className="mr-1.5 inline -translate-y-px" strokeWidth={3} /> Satz erledigt
                </Button>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1 rounded-3xl border border-ok/50 bg-surface p-6 text-center">
              <CircleCheck size={32} className="text-ok" />
              <span className="text-base font-semibold text-fg">{allDone ? 'Alle Sätze erledigt' : 'Übung fertig'}</span>
              <span className="text-xs text-muted">{allDone ? 'Stark! Du kannst das Training jetzt beenden.' : 'Wische weiter zur nächsten Übung.'}</span>
            </div>
          )}

          <div className="flex justify-center">
            <RestTimer />
          </div>

          {showTechnique && (sets.some((s) => s.done) || row.technique !== undefined) && (
            <TechniqueRating
              size="lg"
              value={row.technique}
              previous={last?.technique}
              onChange={(n) => db.workoutLogExercises.update(row.id, { technique: n })}
            />
          )}
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-md grid-cols-2 gap-2 px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Button onClick={() => go(-1)} disabled={index === 0}>
          <ChevronLeft size={16} className="mr-1 inline" /> Zurück
        </Button>
        {allDone ? (
          <Button variant="primary" onClick={onClose}>
            Fertig
          </Button>
        ) : (
          <Button onClick={() => go(1)} disabled={index >= rows.length - 1}>
            Weiter <ChevronRight size={16} className="ml-1 inline" />
          </Button>
        )}
      </div>
    </div>,
    document.body,
  )
}
