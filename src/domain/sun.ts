import type { EntityMap } from '../data/source';
import { isAvailable } from './entities';

export interface SunEvent { kind: 'rising' | 'setting'; at: string }

/** The next sunrise (at night) or sunset (by day) from HA's sun.sun. */
export function nextSunEvent(entities: EntityMap): SunEvent | null {
  const sun = entities['sun.sun'];
  if (!isAvailable(sun)) return null;
  const kind = sun.state === 'above_horizon' ? 'setting' : 'rising';
  const at = sun.attributes[kind === 'setting' ? 'next_setting' : 'next_rising'];
  return typeof at === 'string' ? { kind, at } : null;
}
