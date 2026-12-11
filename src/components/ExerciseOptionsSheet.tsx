import { ArrowLeftRight, Trash2 } from 'lucide-react'
import Sheet from './Sheet'
import { Button, DecimalInput, Field, Input } from './ui'
import { db } from '../db/db'
import { WEIGHT_STEPS } from '../lib/weightStep'
import type { Exercise } from '../models/types'
import { trackedDeviceFields, type DeviceKey } from '../lib/logLook'

/**
 * Alles, was man an einer Übung im Log seltener braucht - hinter dem „⋯“ im Kartenkopf, damit
 * die Karte selbst nur Sätze zeigt. Geräte-Einstellungen und Notiz hängen an der Übung und
 * gelten für jede Einheit.
 */
export default function ExerciseOptionsSheet({
  open,
  exerciseId,
  exercise,
  stepLabel,
  showStep,
  onSwap,
  onDelete,
  onClose,
}: {
  open: boolean
  exerciseId: string
  exercise?: Exercise
  /** Beschriftung der automatischen Schrittweite, z.B. „Auto (2,5 kg, gelernt)“. */
  stepLabel: string
  showStep: boolean
  onSwap: () => void
  onDelete: () => void
  onClose: () => void
}) {
  const fields = trackedDeviceFields(exercise)
  return (
    <Sheet
      open={open}
      title={exercise?.name ?? 'Übung'}
      onClose={onClose}
      footer={
        <div className="grid grid-cols-2 gap-2">
          <Button
            onClick={() => {
              onClose()
              onSwap()
            }}
          >
            <ArrowLeftRight size={14} className="mr-1 inline" /> Tauschen
          </Button>
          <Button
            variant="ghost"
            className="text-danger!"
            onClick={() => {
              onClose()
              onDelete()
            }}
          >
            <Trash2 size={14} className="mr-1 inline" /> Entfernen
          </Button>
        </div>
      }
    >
      {fields.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {fields.map((f) => (
            <Field key={f.key} label={f.label}>
              <DecimalInput
                value={exercise?.[f.key]}
                onChange={(n) => db.exercises.update(exerciseId, { [f.key]: n } as Partial<Record<DeviceKey, number>>)}
                aria-label={`${f.label}-Einstellung`}
                placeholder="–"
              />
            </Field>
          ))}
        </div>
      )}
      <Field label="Notiz zur Übung">
        <Input
          value={exercise?.notes ?? ''}
          onChange={(e) => db.exercises.update(exerciseId, { notes: e.target.value })}
          placeholder="z.B. Griff, Technik – bleibt an der Übung gespeichert"
        />
      </Field>
      {showStep && (
        <Field label="Schrittweite der ± Knöpfe">
          <select
            value={exercise?.weightStepKg ?? ''}
            onChange={(e) => void db.exercises.update(exerciseId, { weightStepKg: e.target.value ? Number(e.target.value) : undefined })}
            className="rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-fg"
          >
            <option value="">{stepLabel}</option>
            {WEIGHT_STEPS.map((st) => (
              <option key={st} value={st}>
                {st.toLocaleString('de-DE')} kg
              </option>
            ))}
          </select>
        </Field>
      )}
      <p className="text-xs text-muted">Satz-Kreis lange drücken markiert einen Aufwärmsatz (W).</p>
    </Sheet>
  )
}
