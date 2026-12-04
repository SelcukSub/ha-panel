import type { EntityMap } from '../data/source';
import type { HeatingProgramConfig } from '../config/schema';
import { isAvailable, readNumber } from './entities';

export const TIME_STEP_MIN = 15;
const DAY_MIN = 24 * 60;

interface ProgramField {
  entityId: string;
  exists: boolean;
  available: boolean;
}

export interface ProgramTemp extends ProgramField {
  value: number | null;
  min: number;
  max: number;
  step: number;
}

export interface ProgramTime extends ProgramField {
  /** Minutes after midnight. */
  minutes: number | null;
}

export interface HeatingProgramState {
  dayTemp: ProgramTemp;
  nightTemp: ProgramTemp;
  dayStart: ProgramTime;
  nightStart: ProgramTime;
  active: ProgramField & { isDay: boolean | null };
}

const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

/** "HH:MM" or "HH:MM:SS" (input_datetime state) → minutes after midnight. */
export function parseClock(s: string): number | null {
  const m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(s);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? h * 60 + min : null;
}

export const formatMinutes = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** The time format input_datetime.set_datetime expects. */
export const serviceTime = (m: number) => `${formatMinutes(m)}:00`;

/** One tap on a time stepper: to the next 15-minute mark in that direction, inside [min, max]. */
export function stepTime(current: number, direction: 1 | -1, min: number, max: number): number {
  const snapped = direction > 0
    ? Math.floor(current / TIME_STEP_MIN) * TIME_STEP_MIN + TIME_STEP_MIN
    : Math.ceil(current / TIME_STEP_MIN) * TIME_STEP_MIN - TIME_STEP_MIN;
  const next = Math.min(max, Math.max(min, snapped));
  // If HA already holds an out-of-order pair, clamping could move the time against the tap; stay put instead.
  return direction > 0 ? Math.max(current, next) : Math.min(current, next);
}

/** The day program has to start before the night program. */
export function timeBounds(which: 'day' | 'night', dayStart: number | null, nightStart: number | null) {
  return which === 'day'
    ? { min: 0, max: (nightStart ?? DAY_MIN) - TIME_STEP_MIN }
    : { min: dayStart === null ? 0 : dayStart + TIME_STEP_MIN, max: DAY_MIN - TIME_STEP_MIN };
}

function tempField(entities: EntityMap, entityId: string): ProgramTemp {
  const e = entities[entityId];
  const a = e?.attributes ?? {};
  return {
    entityId,
    exists: !!e,
    available: isAvailable(e),
    value: readNumber(entities, entityId),
    min: num(a.min, 5),
    max: num(a.max, 30),
    step: num(a.step, 0.5),
  };
}

function timeField(entities: EntityMap, entityId: string): ProgramTime {
  const e = entities[entityId];
  const available = isAvailable(e);
  return { entityId, exists: !!e, available, minutes: available ? parseClock(e.state) : null };
}

export function heatingProgramState(entities: EntityMap, cfg: HeatingProgramConfig): HeatingProgramState {
  const active = entities[cfg.active];
  const available = isAvailable(active);
  return {
    dayTemp: tempField(entities, cfg.dayTemp),
    nightTemp: tempField(entities, cfg.nightTemp),
    dayStart: timeField(entities, cfg.dayStart),
    nightStart: timeField(entities, cfg.nightStart),
    active: {
      entityId: cfg.active,
      exists: !!active,
      available,
      isDay: available && (active.state === 'on' || active.state === 'off') ? active.state === 'on' : null,
    },
  };
}

export interface ProgramValues {
  dayTemp: number | null;
  nightTemp: number | null;
  dayStart: number | null;
  nightStart: number | null;
}

/** What happens next: during the day the night program starts, and vice versa. */
export function nextTransition(isDay: boolean | null, v: ProgramValues): { toDay: boolean; at: number | null; temp: number | null } | null {
  if (isDay === null) return null;
  return isDay ? { toDay: false, at: v.nightStart, temp: v.nightTemp } : { toDay: true, at: v.dayStart, temp: v.dayTemp };
}
