import type { ServiceCall } from '../data/source';
import type { LampState } from './entities';

/** Service calls that switch the given lamps on/off, split by domain. Unavailable lamps are skipped. */
export function lampCalls(lamps: LampState[], on: boolean, brightnessPct?: number): ServiceCall[] {
  const usable = lamps.filter((l) => l.available);
  const lights = usable.filter((l) => l.dimmable).map((l) => l.entityId);
  const relays = usable.filter((l) => !l.dimmable).map((l) => l.entityId);
  const service = on ? 'turn_on' : 'turn_off';
  const calls: ServiceCall[] = [];
  if (lights.length) {
    calls.push({ domain: 'light', service, entityId: lights, ...(on && brightnessPct ? { data: { brightness_pct: brightnessPct } } : {}) });
  }
  if (relays.length) calls.push({ domain: 'switch', service, entityId: relays });
  return calls;
}
