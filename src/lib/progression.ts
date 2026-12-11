import type { WorkoutSet } from '../models/types'
import { relevantSets } from './planSync'

/*
 * Steigerungs-Vorschlag (Doppelprogression): Wurden beim letzten Mal alle geplanten
 * Arbeitssätze am oberen Ende des Wiederholungsbereichs geschafft, ist heute mehr Gewicht dran.
 * Reine Rechnung ohne Datenbank.
 */

/** "8-12" → 8..12, "10" → 10..10, sonst nichts. */
export function repRange(planReps: string): { min: number; max: number } | undefined {
  const range = planReps.match(/^\s*(\d+)\s*[-–]\s*(\d+)\s*$/)
  if (range) return { min: Number(range[1]), max: Number(range[2]) }
  const single = planReps.match(/^\s*(\d+)\s*$/)
  if (single) return { min: Number(single[1]), max: Number(single[1]) }
  return undefined
}

export interface ProgressionSuggestion {
  /** Gewicht vom letzten Mal (schwerster Arbeitssatz). */
  fromKg: number
  /** Vorgeschlagenes Gewicht für heute. */
  weightKg: number
  /** Geschaffte Wiederholungen beim letzten Mal, z.B. "3×12". */
  achieved: string
}

export function suggestProgression({
  planReps,
  plannedSets,
  lastSets,
  stepKg,
}: {
  planReps: string
  plannedSets: number
  lastSets: WorkoutSet[] | undefined
  stepKg: number
}): ProgressionSuggestion | undefined {
  const range = repRange(planReps)
  if (!range || !lastSets || stepKg <= 0) return undefined
  const working = relevantSets(lastSets).filter((s) => !s.warmup)
  if (working.length === 0 || working.length < plannedSets) return undefined
  const weights = working.map((s) => s.weightKg)
  if (weights.some((w) => w === undefined || w <= 0)) return undefined
  const top = Math.max(...(weights as number[]))
  // Nur die Sätze mit dem Arbeitsgewicht zählen - leichtere Back-off-Sätze dürfen weniger haben,
  // müssen aber auch das obere Ende schaffen, sonst ist es noch zu früh.
  if (working.some((s) => (s.reps ?? 0) < range.max)) return undefined
  const minReps = Math.min(...working.map((s) => s.reps ?? 0))
  return {
    fromKg: top,
    weightKg: Math.round((top + stepKg) * 100) / 100,
    achieved: `${working.length}×${minReps}`,
  }
}
