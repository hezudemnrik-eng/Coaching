import { describe, expect, it } from 'vitest'
import type { WorkoutSet } from '../models/types'
import { repRange, suggestProgression } from './progression'

const set = (reps: number, weightKg: number, extra: Partial<WorkoutSet> = {}): WorkoutSet => ({ id: crypto.randomUUID(), workoutLogExerciseId: 'r', setNumber: 1, reps, weightKg, done: true, ...extra })

describe('repRange', () => {
  it('liest Bereich und Einzelwert', () => {
    expect(repRange('8-12')).toEqual({ min: 8, max: 12 })
    expect(repRange('10')).toEqual({ min: 10, max: 10 })
    expect(repRange('AMRAP')).toBeUndefined()
  })
})

describe('suggestProgression', () => {
  it('oberes Ende in allen Sätzen → mehr Gewicht', () => {
    expect(suggestProgression({ planReps: '8-12', plannedSets: 3, lastSets: [set(12, 60), set(12, 60), set(13, 60)], stepKg: 2.5 })).toEqual({
      fromKg: 60,
      weightKg: 62.5,
      achieved: '3×12',
    })
  })
  it('ein Satz darunter → noch kein Vorschlag', () => {
    expect(suggestProgression({ planReps: '8-12', plannedSets: 3, lastSets: [set(12, 60), set(12, 60), set(10, 60)], stepKg: 2.5 })).toBeUndefined()
  })
  it('zu wenige Sätze oder kein Gewicht → nichts', () => {
    expect(suggestProgression({ planReps: '10', plannedSets: 3, lastSets: [set(10, 60), set(10, 60)], stepKg: 2.5 })).toBeUndefined()
    expect(suggestProgression({ planReps: '10', plannedSets: 1, lastSets: [set(10, 0)], stepKg: 2.5 })).toBeUndefined()
  })
  it('Aufwärmsätze zählen nicht', () => {
    expect(suggestProgression({ planReps: '10', plannedSets: 2, lastSets: [set(5, 20, { warmup: true }), set(10, 50), set(10, 50)], stepKg: 5 })?.weightKg).toBe(55)
  })
})
