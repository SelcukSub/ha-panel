import type { EntityMap } from '../data/source';
import { isAvailable } from './entities';
import { copy } from '../i18n';

export type ValveMode = 'off' | 'auto' | 'heat' | 'unknown';

export interface ValveState {
  entityId: string;
  label: string;
  exists: boolean;
  available: boolean;
  mode: ValveMode;
  target: number | null;
  heating: boolean;
  min: number;
  max: number;
  step: number;
}

const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

export function valveState(entities: EntityMap, entityId: string, roomTemp: number | null, label: string): ValveState {
  const e = entities[entityId];
  const available = isAvailable(e);
  const a = e?.attributes ?? {};
  const mode: ValveMode = available && ['off', 'auto', 'heat'].includes(e.state) ? (e.state as ValveMode) : 'unknown';
  const target = typeof a.temperature === 'number' ? a.temperature : null;
  // Prefer what the valve reports; the target-vs-room guess is only a fallback for valves without hvac_action.
  const heating = !available
    ? false
    : typeof a.hvac_action === 'string'
      ? a.hvac_action === 'heating'
      : mode === 'heat' && target !== null && roomTemp !== null && target > roomTemp;
  return {
    entityId,
    label,
    exists: !!e,
    available,
    mode,
    target,
    heating,
    min: num(a.min_temp, 5),
    max: num(a.max_temp, 30),
    step: num(a.target_temp_step, 0.5),
  };
}

export function valveLabels(count: number): string[] {
  if (count === 1) return [copy.climate.valve];
  return Array.from({ length: count }, (_, i) => copy.climate.valveN(i + 1));
}

export function heatingWithOpenWindow(rooms: { name: string; windowOpen: boolean | null; heating: boolean }[]): string[] {
  return rooms.filter((r) => r.windowOpen === true && r.heating).map((r) => r.name);
}
