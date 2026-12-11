import type { Exercise } from '../models/types'

/** Geräte-Einstellungen, die an einer Übung erfasst werden können. */
export const DEVICE_FIELDS = [
  { track: 'trackSeat', key: 'seat', label: 'Sitz' },
  { track: 'trackPad', key: 'pad', label: 'Polster' },
  { track: 'trackCableHeight', key: 'cableHeight', label: 'Kabelturmhöhe' },
  { track: 'trackBackrest', key: 'backrest', label: 'Rückenlehne' },
] as const

export type DeviceKey = (typeof DEVICE_FIELDS)[number]['key']

export function trackedDeviceFields(exercise: Exercise | undefined) {
  return exercise ? DEVICE_FIELDS.filter((f) => exercise[f.track]) : []
}

export const TECHNIQUE_LABELS = ['', 'Unsauber', 'Wackelig', 'Okay', 'Sauber', 'Perfekt'] as const
