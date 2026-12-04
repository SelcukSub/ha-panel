import { openingStates, presence, presenceFor, batteries, collapseBatteries, timeline, sinceText, lastOpened } from './security';
import type { EntityMap, LogEntry } from '../data/source';

const e = (entityId: string, state: string, attributes: Record<string, unknown> = {}, lastChanged = '2026-09-27T04:07:00Z') =>
  ({ entityId, state, attributes, lastChanged });

const E: EntityMap = {
  'binary_sensor.door': e('binary_sensor.door', 'off'),
  'binary_sensor.win': e('binary_sensor.win', 'on'),
  'binary_sensor.gone': e('binary_sensor.gone', 'unavailable'),
  'person.s': e('person.s', 'not_home', { friendly_name: 'Alex' }),
  'sensor.a_battery': e('sensor.a_battery', '75', { device_class: 'battery', friendly_name: 'A Battery' }),
  'sensor.b_battery': e('sensor.b_battery', '100', { device_class: 'battery' }),
  'sensor.c_battery': e('sensor.c_battery', '99', { device_class: 'battery' }),
  'sensor.d_battery': e('sensor.d_battery', 'unknown', { device_class: 'battery' }),
  'sensor.temp': e('sensor.temp', '20', { device_class: 'temperature' }),
};

test('opening states', () => {
  const o = openingStates([
    { entity: 'binary_sensor.door', name: 'Dış kapı', kind: 'door' },
    { entity: 'binary_sensor.win', name: 'Salon penceresi', kind: 'window' },
    { entity: 'binary_sensor.gone', name: 'X', kind: 'window' },
  ], E);
  expect(o.map((x) => x.state)).toEqual(['closed', 'open', 'unknown']);
});

test('presence', () => {
  expect(presence(['person.s', 'person.none'], E)).toEqual([
    { entityId: 'person.s', name: 'Alex', home: false, since: '2026-09-27T04:07:00Z', picture: null },
  ]);
});

test('presence keeps the HA profile picture', () => {
  const withPic = { ...E, 'person.s': e('person.s', 'home', { friendly_name: 'Alex', entity_picture: '/api/image/serve/abc/512x512' }) };
  expect(presence(['person.s'], withPic)[0].picture).toBe('/api/image/serve/abc/512x512');
});

test('presenceFor says how long someone has been home or away', () => {
  const now = new Date('2026-09-27T10:00:00Z');
  const p = (since: string, home = false) => presenceFor({ entityId: 'person.s', name: 'S', home, since, picture: null }, now);
  expect(p('2026-09-27T09:58:00Z')).toBe('Az önce çıktı');
  expect(p('2026-09-27T09:58:00Z', true)).toBe('Az önce geldi');
  expect(p('2026-09-27T09:20:00Z')).toBe('40 dk\'dır dışarıda');
  expect(p('2026-09-27T07:30:00Z', true)).toBe('2 saattir evde');
  expect(p('2026-09-25T09:00:00Z')).toBe('2 gündür dışarıda');
});

test('batteries are numeric battery sensors, lowest first, named by labels', () => {
  const b = batteries(E, { 'sensor.a_battery': 'Salon sensörü' });
  expect(b.map((x) => [x.name, x.level])).toEqual([['Salon sensörü', 75], ['C', 99], ['B', 100]]);
  const c = collapseBatteries(b, 99);
  expect(c.shown.map((x) => x.level)).toEqual([75]);
  expect(c.rest).toEqual({ count: 2, min: 99, max: 100 });
});

test('timeline pairs a door open with its close and keeps still-open windows', () => {
  const log: LogEntry[] = [
    { entityId: 'binary_sensor.door', state: 'on', when: '2026-09-27T14:22:00Z' },
    { entityId: 'binary_sensor.door', state: 'off', when: '2026-09-27T14:23:00Z' },
    { entityId: 'binary_sensor.win', state: 'on', when: '2026-09-27T04:07:00Z' },
    { entityId: 'person.s', state: 'not_home', when: '2026-09-27T09:00:00Z' },
  ];
  const t = timeline(log, [
    { entity: 'binary_sensor.door', name: 'Dış kapı', kind: 'door' },
    { entity: 'binary_sensor.win', name: 'Yatak Odası penceresi', kind: 'window' },
  ], [{ entityId: 'person.s', name: 'Alex', home: false, since: '', picture: null }]);
  expect(t.map((x) => [x.title, x.detail])).toEqual([
    ['Dış kapı açıldı', '1 dakika sonra kapandı'],
    ['Alex evden çıktı', ''],
    ['Yatak Odası penceresi açıldı', 'Hâlâ açık'],
  ]);
});

test('since text', () => {
  const now = new Date('2026-09-27T16:12:00Z');
  expect(sinceText('2026-09-27T04:07:00Z', now)).toMatch(/^Açık · açılış \d\d:\d\d$/);
  expect(sinceText('2026-09-25T10:00:00Z', now)).toBe('24 saatten uzun süredir açık');
});

test('lastOpened finds the most recent opening of an entity', () => {
  const log = [
    { entityId: 'binary_sensor.door', state: 'on', when: '2026-09-27T09:00:00Z' },
    { entityId: 'binary_sensor.door', state: 'off', when: '2026-09-27T09:01:00Z' },
    { entityId: 'binary_sensor.door', state: 'on', when: '2026-09-27T17:49:00Z' },
  ];
  expect(lastOpened(log, 'binary_sensor.door')).toBe('2026-09-27T17:49:00Z');
  expect(lastOpened(log, 'binary_sensor.x')).toBeNull();
});

test('healthy batteries fold away and at most four that need attention stay visible', () => {
  const list = [10, 20, 30, 40, 50, 60, 85, 99].map((level, i) => ({ entityId: `s.${i}`, name: `B${i}`, level }));
  const c = collapseBatteries(list, 80, 4);
  expect(c.shown.map((b) => b.level)).toEqual([10, 20, 30, 40]);
  expect(c.rest).toEqual({ count: 4, min: 50, max: 99 });
});
