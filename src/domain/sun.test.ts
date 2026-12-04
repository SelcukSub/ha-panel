import type { EntityMap } from '../data/source';
import { nextSunEvent } from './sun';

const sun = (state: string): EntityMap => ({
  'sun.sun': { entityId: 'sun.sun', state, lastChanged: '', attributes: {
    next_rising: '2026-01-16T05:00:00+00:00', next_setting: '2026-01-15T15:00:00+00:00' } },
});

test('by day the next event is sunset, at night sunrise', () => {
  expect(nextSunEvent(sun('above_horizon'))).toEqual({ kind: 'setting', at: '2026-01-15T15:00:00+00:00' });
  expect(nextSunEvent(sun('below_horizon'))).toEqual({ kind: 'rising', at: '2026-01-16T05:00:00+00:00' });
});

test('no sun entity, no event', () => {
  expect(nextSunEvent({})).toBeNull();
});
