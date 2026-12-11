import type { WorkoutSet } from '../models/types'
import { estimateOneRepMax } from './calculator'
import { relevantSets } from './planSync'

/*
 * Rückblick nach „Training beenden“: Dauer, Volumen im Vergleich zum letzten Mal, neue
 * Rekorde und die eigene Technik-Bewertung. Reine Rechnung ohne Datenbank.
 */

export interface SummaryExercise {
  exerciseId: string
  name: string
  sets: WorkoutSet[]
  technique?: number
}

export interface PriorBest {
  weightKg: number
  oneRepMax: number
}

export interface WorkoutRecord {
  exerciseId: string
  name: string
  kind: 'gewicht' | '1rm'
  value: number
  before?: number
}

export interface WorkoutSummary {
  durationSeconds?: number
  setsDone: number
  setsTotal: number
  volumeKg: number
  previousVolumeKg?: number
  records: WorkoutRecord[]
  technique: { name: string; rating: number }[]
  averageTechnique?: number
}

/** Volumen wie im Log: Arbeitssätze mit Wiederholungen und Gewicht, Aufwärmsätze zählen nicht. */
export function volumeOf(sets: WorkoutSet[]): number {
  return sets.reduce((sum, s) => sum + (!s.warmup && s.reps !== undefined && s.weightKg !== undefined ? s.reps * s.weightKg : 0), 0)
}

/** Bestwerte aus früheren Sätzen einer Übung (ohne Aufwärmsätze). */
export function bestOf(sets: WorkoutSet[]): PriorBest | undefined {
  let weightKg = 0
  let oneRepMax = 0
  for (const s of sets) {
    if (s.warmup || s.weightKg === undefined || s.weightKg <= 0) continue
    weightKg = Math.max(weightKg, s.weightKg)
    if (s.reps !== undefined && s.reps > 0) oneRepMax = Math.max(oneRepMax, estimateOneRepMax(s.weightKg, s.reps))
  }
  return weightKg > 0 ? { weightKg, oneRepMax } : undefined
}

export function summarizeWorkout({
  exercises,
  priorBest,
  previousVolumeKg,
  startedAt,
  completedAt,
}: {
  exercises: SummaryExercise[]
  priorBest: Map<string, PriorBest>
  previousVolumeKg?: number
  startedAt?: string
  completedAt?: string
}): WorkoutSummary {
  const allSets = exercises.flatMap((e) => e.sets)
  const records: WorkoutRecord[] = []
  for (const e of exercises) {
    const today = bestOf(relevantSets(e.sets))
    const prior = priorBest.get(e.exerciseId)
    // Ohne frühere Einheit ist alles ein „Rekord“ - das wäre beim ersten Training nur Rauschen.
    if (!today || !prior) continue
    if (today.weightKg > prior.weightKg) {
      records.push({ exerciseId: e.exerciseId, name: e.name, kind: 'gewicht', value: today.weightKg, before: prior.weightKg })
    } else if (today.oneRepMax > prior.oneRepMax + 0.05) {
      records.push({ exerciseId: e.exerciseId, name: e.name, kind: '1rm', value: Math.round(today.oneRepMax * 10) / 10, before: Math.round(prior.oneRepMax * 10) / 10 })
    }
  }
  const technique = exercises.filter((e) => e.technique !== undefined).map((e) => ({ name: e.name, rating: e.technique! }))
  const durationSeconds =
    startedAt && completedAt ? Math.max(0, Math.floor((new Date(completedAt).getTime() - new Date(startedAt).getTime()) / 1000)) : undefined
  return {
    durationSeconds,
    setsDone: allSets.filter((s) => s.done).length,
    setsTotal: allSets.length,
    volumeKg: volumeOf(allSets),
    previousVolumeKg,
    records,
    technique,
    averageTechnique: technique.length ? Math.round((technique.reduce((s, t) => s + t.rating, 0) / technique.length) * 10) / 10 : undefined,
  }
}
