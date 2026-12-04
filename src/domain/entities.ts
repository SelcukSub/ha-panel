import { intlLocale } from '../i18n';
import type { EntityMap, EntityState } from '../data/source';
import type { EntityRef } from '../config/schema';

const DEAD = new Set(['unavailable', 'unknown']);

export function isAvailable(e: EntityState | undefined): e is EntityState {
  return !!e && !DEAD.has(e.state);
}

export function readNumber(entities: EntityMap, ref: EntityRef | undefined): number | null {
  if (!ref) return null;
  const id = typeof ref === 'string' ? ref : ref.entity;
  const e = entities[id];
  if (!isAvailable(e)) return null;
  const raw = typeof ref === 'string' ? e.state : e.attributes[ref.attribute];
  const n = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN;
  return Number.isFinite(n) ? n : null;
}

export interface LampState {
  entityId: string;
  name: string;
  exists: boolean;
  available: boolean;
  on: boolean;
  dimmable: boolean;
  brightnessPct: number | null;
  kelvin: number | null;
}

function displayName(e: EntityState | undefined, entityId: string, roomName: string): string {
  const raw = typeof e?.attributes.friendly_name === 'string' ? e.attributes.friendly_name : entityId.split('.')[1];
  const stripped = raw.startsWith(roomName + ' ') ? raw.slice(roomName.length + 1) : raw;
  return stripped.charAt(0).toLocaleUpperCase(intlLocale()) + stripped.slice(1);
}

export function lampState(entities: EntityMap, entityId: string, roomName: string, labels: Record<string, string> = {}): LampState {
  const e = entities[entityId];
  const available = isAvailable(e);
  const on = available && e.state === 'on';
  const b = e?.attributes.brightness;
  const k = e?.attributes.color_temp_kelvin;
  return {
    entityId,
    name: labels[entityId] ?? displayName(e, entityId, roomName),
    exists: !!e,
    available,
    on,
    dimmable: entityId.startsWith('light.'),
    brightnessPct: on && typeof b === 'number' ? Math.round((b / 255) * 100) : null,
    kelvin: on && typeof k === 'number' ? k : null,
  };
}
