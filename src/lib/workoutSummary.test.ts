import { describe, expect, it } from 'vitest'
import type { WorkoutSet } from '../models/types'
import { bestOf, summarizeWorkout } from './workoutSummary'

const set = (reps: number, weightKg: number, extra: Partial<WorkoutSet> = {}): WorkoutSet => ({ id: crypto.randomUUID(), workoutLogExerciseId: 'r', setNumber: 1, reps, weightKg, done: true, ...extra })

describe('summarizeWorkout', () => {
  it('Volumen, Rekorde und Technik', () => {
    const prior = new Map([
      ['a', bestOf([set(10, 60)])!],
      ['b', bestOf([set(5, 100)])!],
    ])
    const s = summarizeWorkout({
      exercises: [
        { exerciseId: 'a', name: 'Bank', sets: [set(8, 62.5), set(5, 20, { warmup: true })], technique: 4 },
        { exerciseId: 'b', name: 'Kniebeuge', sets: [set(8, 100)], technique: 3 },
        { exerciseId: 'c', name: 'Neu', sets: [set(10, 30)] },
      ],
      priorBest: prior,
      previousVolumeKg: 1000,
      startedAt: '2026-12-01T10:00:00Z',
      completedAt: '2026-12-01T11:00:00Z',
    })
    expect(s.volumeKg).toBe(8 * 62.5 + 800 + 300)
    expect(s.durationSeconds).toBe(3600)
    expect(s.records.map((r) => [r.name, r.kind])).toEqual([
      ['Bank', 'gewicht'],
      ['Kniebeuge', '1rm'],
    ])
    expect(s.averageTechnique).toBe(3.5)
  })
})
