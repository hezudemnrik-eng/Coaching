import { describe, expect, it } from 'vitest'
import type { TrainingPlanExercise, WorkoutSet } from '../models/types'
import { diffPlan, type LoggedExercise } from './planSync'

const pe = (exerciseId: string, order: number, patch: Partial<TrainingPlanExercise> = {}): TrainingPlanExercise => ({
  id: `pe-${exerciseId}`,
  planId: 'p',
  exerciseId,
  order,
  sets: 3,
  reps: '8-12',
  targetWeightKg: 50,
  ...patch,
})
const sets = (n: number, reps: number, weightKg: number, extra: Partial<WorkoutSet> = {}): WorkoutSet[] =>
  Array.from({ length: n }, (_, i) => ({ id: `s${i}`, workoutLogExerciseId: 'r', setNumber: i + 1, reps, weightKg, done: true, ...extra }))
const logged = (exerciseId: string, order: number, s: WorkoutSet[]): LoggedExercise => ({ rowId: `r-${exerciseId}`, exerciseId, order, sets: s })

describe('diffPlan', () => {
  it('keine Änderung, wenn wie geplant trainiert', () => {
    expect(diffPlan([pe('a', 0), pe('b', 1)], [logged('a', 0, sets(3, 10, 50)), logged('b', 1, sets(3, 8, 50))])).toEqual([])
  })
  it('erkennt Gewicht, Sätze und Wiederholungen außerhalb des Bereichs', () => {
    const [c] = diffPlan([pe('a', 0)], [logged('a', 0, sets(4, 6, 55))])
    expect(c).toMatchObject({ kind: 'update', patch: { sets: 4, reps: '6', targetWeightKg: 55 } })
  })
  it('neue und fehlende Übungen', () => {
    const changes = diffPlan([pe('a', 0), pe('b', 1)], [logged('a', 0, sets(3, 10, 50)), logged('c', 1, sets(2, 12, 20))])
    expect(changes.map((c) => c.kind).sort()).toEqual(['add', 'remove'])
  })
  it('übersprungene Übung im Log ändert nichts', () => {
    expect(diffPlan([pe('a', 0)], [logged('a', 0, sets(3, 10, 50, { done: false, reps: undefined, weightKg: undefined }))])).toEqual([])
  })
  it('Reihenfolge', () => {
    const changes = diffPlan([pe('a', 0), pe('b', 1)], [logged('b', 0, sets(3, 10, 50)), logged('a', 1, sets(3, 10, 50))])
    expect(changes).toEqual([{ kind: 'order', key: 'order', orderedExerciseIds: ['b', 'a'] }])
  })
})
