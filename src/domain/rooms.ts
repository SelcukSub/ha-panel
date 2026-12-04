import type { EntityMap } from '../data/source';
import type { RoomConfig } from '../config/schema';
import { lampState, readNumber, isAvailable, type LampState } from './entities';

export interface RoomSummary {
  room: RoomConfig;
  lamps: LampState[];
  lightsOn: number;
  offline: number;
  missing: string[];
  lit: boolean;
  brightnessPct: number | null;
  temperature: number | null;
  humidity: number | null;
  windowOpen: boolean | null;
  /** none = no sensor configured, missing = configured but not in HA, offline = unavailable/unknown/non-numeric */
  temperatureState: 'ok' | 'none' | 'missing' | 'offline';
  temperatureUpdated?: string;
}

export function roomSummary(room: RoomConfig, entities: EntityMap, hidden: string[] = [], labels: Record<string, string> = {}): RoomSummary {
  const lamps = room.lights.filter((id) => !hidden.includes(id)).map((id) => lampState(entities, id, room.name, labels));
  const on = lamps.filter((l) => l.on);
  const dimmed = on.map((l) => l.brightnessPct).filter((b): b is number => b !== null);
  const w = room.window ? entities[room.window] : undefined;
  const temperature = readNumber(entities, room.temperature);
  const tempEntity = room.temperature ? (typeof room.temperature === 'string' ? room.temperature : room.temperature.entity) : undefined;
  return {
    room,
    lamps,
    lightsOn: on.length,
    offline: lamps.filter((l) => !l.available).length,
    missing: lamps.filter((l) => !l.exists).map((l) => l.entityId),
    lit: on.length > 0,
    brightnessPct: dimmed.length ? Math.round(dimmed.reduce((a, b) => a + b, 0) / dimmed.length) : null,
    temperature,
    temperatureUpdated: tempEntity ? entities[tempEntity]?.lastUpdated : undefined,
    temperatureState: !tempEntity ? 'none' : !entities[tempEntity] ? 'missing' : temperature === null ? 'offline' : 'ok',
    humidity: readNumber(entities, room.humidity),
    windowOpen: isAvailable(w) ? w.state === 'on' : null,
  };
}

export const openWindows = (summaries: RoomSummary[]) =>
  summaries.filter((r) => r.windowOpen === true).map((r) => r.room.name);

export function averageTemperature(summaries: RoomSummary[], excludeIds: string[]): number | null {
  const temps = summaries
    .filter((r) => !excludeIds.includes(r.room.id))
    .map((r) => r.temperature)
    .filter((n): n is number => n !== null);
  return temps.length ? Math.round((temps.reduce((a, b) => a + b, 0) / temps.length) * 10) / 10 : null;
}

export function greetingKey(hour: number): 'morning' | 'afternoon' | 'evening' | 'night' {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'afternoon';
  if (hour >= 18 && hour < 23) return 'evening';
  return 'night';
}
