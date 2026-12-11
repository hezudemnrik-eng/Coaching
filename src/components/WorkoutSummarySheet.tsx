import { Trophy } from 'lucide-react'
import Sheet from './Sheet'
import { Button, StatBadge } from './ui'
import { useUnits } from '../lib/units'
import { formatDuration } from '../lib/calculator'
import { TECHNIQUE_LABELS } from '../lib/logLook'
import type { WorkoutSummary } from '../lib/workoutSummary'

/** Rückblick direkt nach „Training beenden“ - danach ggf. die Frage nach dem Plan. */
export default function WorkoutSummarySheet({
  summary,
  nextLabel,
  onClose,
}: {
  summary: WorkoutSummary | null
  nextLabel: string
  onClose: () => void
}) {
  const units = useUnits()
  if (!summary) return null
  const diff = summary.previousVolumeKg ? Math.round(((summary.volumeKg - summary.previousVolumeKg) / summary.previousVolumeKg) * 100) : undefined
  return (
    <Sheet
      open
      title="Training geschafft 💪"
      onClose={onClose}
      footer={
        <Button variant="primary" onClick={onClose}>
          {nextLabel}
        </Button>
      }
    >
      <div className="grid grid-cols-3 gap-2">
        <StatBadge label="Dauer" value={summary.durationSeconds !== undefined ? formatDuration(summary.durationSeconds) : '–'} />
        <StatBadge label="Sätze" value={`${summary.setsDone} / ${summary.setsTotal}`} tone={summary.setsDone === summary.setsTotal ? 'ok' : 'default'} />
        <StatBadge label="Volumen" value={units.format(summary.volumeKg, 'weight', 0)} />
      </div>
      {diff !== undefined && (
        <p className={`text-center text-sm ${diff >= 0 ? 'text-ok' : 'text-muted'}`}>
          {diff >= 0 ? '▲' : '▼'} {Math.abs(diff)} % Volumen gegenüber dem letzten Mal ({units.format(summary.previousVolumeKg, 'weight', 0)})
        </p>
      )}

      {summary.records.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Neue Rekorde</h3>
          {summary.records.map((r) => (
            <div key={r.exerciseId} className="flex items-center gap-3 rounded-xl border border-accent/40 bg-accent/10 px-3 py-2">
              <Trophy size={18} className="shrink-0 text-accent" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-fg">{r.name}</span>
                <span className="block text-xs text-muted">
                  {r.kind === 'gewicht' ? 'Bestgewicht' : 'Geschätztes 1RM'}: {units.format(r.value, 'weight')}
                  {r.before !== undefined ? ` (vorher ${units.format(r.before, 'weight')})` : ''}
                </span>
              </span>
            </div>
          ))}
        </div>
      )}

      {summary.technique.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
            Technik{summary.averageTechnique !== undefined ? ` · Ø ${summary.averageTechnique.toLocaleString('de-DE')}/5` : ''}
          </h3>
          {summary.technique.map((t) => (
            <div key={t.name} className="flex items-center justify-between gap-2 text-sm">
              <span className="truncate text-fg">{t.name}</span>
              <span className="shrink-0 text-muted">
                {'●'.repeat(t.rating)}
                <span className="opacity-30">{'●'.repeat(5 - t.rating)}</span> {TECHNIQUE_LABELS[t.rating]}
              </span>
            </div>
          ))}
        </div>
      )}
    </Sheet>
  )
}
