import type { TrainingPlanExercise, WorkoutSet } from '../models/types'

/*
 * Abgleich nach „Training beenden“: Was wurde im Log anders gemacht als im Trainingstag
 * geplant? Nur wenn es Abweichungen gibt, wird gefragt, ob der Plan übernommen werden soll.
 * Reine Rechnung ohne Datenbank.
 */

export interface LoggedExercise {
  rowId: string
  exerciseId: string
  order: number
  sets: WorkoutSet[]
}

export type PlanChange =
  | { kind: 'add'; key: string; exerciseId: string; sets: number; warmupSets: number; reps: string; targetWeightKg?: number }
  | { kind: 'remove'; key: string; planExerciseId: string; exerciseId: string }
  | {
      kind: 'update'
      key: string
      planExerciseId: string
      exerciseId: string
      /** Nur die geänderten Felder, jeweils mit altem Wert zur Anzeige. */
      patch: Partial<Pick<TrainingPlanExercise, 'sets' | 'warmupSets' | 'reps' | 'targetWeightKg'>>
      before: Partial<Pick<TrainingPlanExercise, 'sets' | 'warmupSets' | 'reps' | 'targetWeightKg'>>
    }
  | { kind: 'order'; key: string; orderedExerciseIds: string[] }

/** Sätze, die tatsächlich etwas aussagen: abgehakt - oder, falls nichts abgehakt ist, alle mit Werten. */
export function relevantSets(sets: WorkoutSet[]): WorkoutSet[] {
  const done = sets.filter((s) => s.done)
  if (done.length) return done
  return sets.filter((s) => s.reps !== undefined || s.weightKg !== undefined)
}

function summarize(sets: WorkoutSet[]) {
  const rel = relevantSets(sets)
  const working = rel.filter((s) => !s.warmup)
  const warmups = rel.filter((s) => s.warmup)
  const weights = working.map((s) => s.weightKg).filter((w): w is number => w !== undefined)
  const reps = working.map((s) => s.reps).filter((r): r is number => r !== undefined)
  const sameReps = reps.length > 0 && reps.length === working.length && reps.every((r) => r === reps[0]) ? reps[0] : undefined
  return {
    working: working.length,
    warmups: warmups.length,
    topWeight: weights.length ? Math.max(...weights) : undefined,
    reps: sameReps,
  }
}

/** Ein Plan-Wiederholungsbereich ("8-12") passt, wenn die Wiederholungen darin liegen. */
function repsMatch(planReps: string, reps: number): boolean {
  const range = planReps.match(/^\s*(\d+)\s*[-–]\s*(\d+)\s*$/)
  if (range) return reps >= Number(range[1]) && reps <= Number(range[2])
  const n = Number.parseInt(planReps, 10)
  return !Number.isFinite(n) || n === reps
}

export function diffPlan(planExercises: TrainingPlanExercise[], logged: LoggedExercise[]): PlanChange[] {
  const changes: PlanChange[] = []
  const plan = [...planExercises].sort((a, b) => a.order - b.order)
  const log = [...logged].sort((a, b) => a.order - b.order)
  const planByExercise = new Map(plan.map((pe) => [pe.exerciseId, pe]))
  const loggedIds = new Set(log.map((l) => l.exerciseId))

  for (const l of log) {
    const s = summarize(l.sets)
    const pe = planByExercise.get(l.exerciseId)
    if (!pe) {
      if (s.working === 0) continue // nur angelegt, nichts gemacht
      changes.push({
        kind: 'add',
        key: `add-${l.exerciseId}`,
        exerciseId: l.exerciseId,
        sets: s.working,
        warmupSets: s.warmups,
        reps: s.reps !== undefined ? String(s.reps) : '10',
        targetWeightKg: s.topWeight,
      })
      continue
    }
    if (s.working === 0) continue // übersprungen - Plan nicht anfassen
    const patch: Extract<PlanChange, { kind: 'update' }>['patch'] = {}
    const before: typeof patch = {}
    if (s.working !== pe.sets) {
      patch.sets = s.working
      before.sets = pe.sets
    }
    if (s.warmups !== (pe.warmupSets ?? 0)) {
      patch.warmupSets = s.warmups
      before.warmupSets = pe.warmupSets ?? 0
    }
    if (s.reps !== undefined && !repsMatch(pe.reps, s.reps)) {
      patch.reps = String(s.reps)
      before.reps = pe.reps
    }
    if (s.topWeight !== undefined && s.topWeight !== pe.targetWeightKg) {
      patch.targetWeightKg = s.topWeight
      before.targetWeightKg = pe.targetWeightKg
    }
    if (Object.keys(patch).length) {
      changes.push({ kind: 'update', key: `upd-${pe.id}`, planExerciseId: pe.id, exerciseId: pe.exerciseId, patch, before })
    }
  }

  for (const pe of plan) {
    if (!loggedIds.has(pe.exerciseId)) {
      changes.push({ kind: 'remove', key: `rm-${pe.id}`, planExerciseId: pe.id, exerciseId: pe.exerciseId })
    }
  }

  // Reihenfolge: nur die Übungen vergleichen, die in beiden vorkommen.
  const common = log.map((l) => l.exerciseId).filter((id) => planByExercise.has(id))
  const planCommon = plan.map((pe) => pe.exerciseId).filter((id) => loggedIds.has(id))
  if (common.length > 1 && common.some((id, i) => id !== planCommon[i])) {
    changes.push({ kind: 'order', key: 'order', orderedExerciseIds: log.map((l) => l.exerciseId) })
  }

  return changes
}
