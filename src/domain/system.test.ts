import { pendingUpdates, offlineDevices, automations, notifications, systemIssues, backupStatus } from './system';
import { parseConfig } from '../config/load';
import type { EntityMap } from '../data/source';

const e = (entityId: string, state: string, attributes: Record<string, unknown> = {}) => ({ entityId, state, attributes, lastChanged: '' });
const parsed = parseConfig({
  rooms: [{ id: 'living', name: 'Salon', icon: 'sofa', lights: ['light.ok', 'light.off', 'light.gone'], temperature: 'sensor.t' }],
  plugs: [{ entity: 'switch.p', name: 'Priz' }],
  system: { zigbeeBridge: 'binary_sensor.z2m' },
});
if (!parsed.ok) throw new Error('bad config');
const config = parsed.config;
const E: EntityMap = {
  'light.ok': e('light.ok', 'on', { friendly_name: 'Tavan' }),
  'light.off': e('light.off', 'unavailable', { friendly_name: 'Spot 3' }),
  'sensor.t': e('sensor.t', '21'),
  'switch.p': e('switch.p', 'on'),
  'update.npm': e('update.npm', 'on', { friendly_name: 'Example Add-on Update', installed_version: '2.12', latest_version: '2.13' }),
  'update.core': e('update.core', 'off', { friendly_name: 'Core Update' }),
  'binary_sensor.z2m': e('binary_sensor.z2m', 'on'),
  'automation.a': e('automation.a', 'on', { friendly_name: 'Sabah rutini', last_triggered: '2026-09-28T05:00:00Z' }),
  'automation.b': e('automation.b', 'off', { friendly_name: 'Balkon' }),
  'sensor.low_battery': e('sensor.low_battery', '12', { device_class: 'battery', friendly_name: 'Kapı Battery' }),
};

test('pending updates', () => {
  expect(pendingUpdates(E)).toEqual([{ entityId: 'update.npm', name: 'Example Add-on', installed: '2.12', latest: '2.13' }]);
});

test('offline devices are configured entities that are missing or unavailable', () => {
  expect(offlineDevices(config, E).map((d) => [d.entityId, d.name, d.room])).toEqual([
    ['light.off', 'Spot 3', 'Salon'],
    ['light.gone', 'gone', 'Salon'],
  ]);
});

test('automations sorted by name with state', () => {
  expect(automations(E).map((a) => [a.name, a.on])).toEqual([['Balkon', false], ['Sabah rutini', true]]);
});

test('issue count adds updates, offline devices, low batteries and a disconnected bridge', () => {
  expect(systemIssues(config, E)).toBe(1 + 2 + 1);
  expect(systemIssues(config, { ...E, 'binary_sensor.z2m': e('binary_sensor.z2m', 'off') })).toBe(5);
});

test('backup status: ok within two days, stale after, none without a backup', () => {
  const now = new Date('2026-09-29T12:00:00Z');
  const withBackup = (iso: string) => ({ ...E, 'sensor.bk': e('sensor.bk', iso, { device_class: 'timestamp' }) });
  const cfg = { ...config, system: { ...config.system, backup: 'sensor.bk' } };
  expect(backupStatus(cfg, withBackup('2026-09-29T00:30:00Z'), now)).toMatchObject({ state: 'ok' });
  expect(backupStatus(cfg, withBackup('2026-09-26T00:30:00Z'), now)).toMatchObject({ state: 'stale' });
  expect(backupStatus(cfg, { ...E, 'sensor.bk': e('sensor.bk', 'unknown') }, now)).toMatchObject({ state: 'none' });
  expect(backupStatus(config, E, now)).toBeNull();
  expect(systemIssues(cfg, withBackup('2026-09-26T00:30:00Z'), now)).toBe(systemIssues(config, E) + 1);
});

describe('phone notifications', () => {
  const withNotify = parseConfig({
    rooms: [{ id: 'living', name: 'Salon', icon: 'sofa', lights: [] }],
    notifications: [
      { entity: 'automation.n_battery', kind: 'battery' },
      { entity: 'automation.n_door', kind: 'door' },
      { entity: 'automation.n_gone', kind: 'zigbee' },
    ],
  });
  if (!withNotify.ok) throw new Error('bad config');
  const cfg = withNotify.config;
  const N: EntityMap = {
    'automation.n_battery': e('automation.n_battery', 'on', { friendly_name: 'Panel bildirimi: Pil', last_triggered: '2026-10-01T05:00:00Z' }),
    'automation.n_door': e('automation.n_door', 'off', { friendly_name: 'Panel bildirimi: Kapı' }),
    'automation.other': e('automation.other', 'on', { friendly_name: 'Balkon' }),
  };

  test('listed in config order with state, last send time and presence need', () => {
    expect(notifications(cfg, N)).toEqual([
      { entityId: 'automation.n_battery', kind: 'battery', on: true, lastTriggered: '2026-10-01T05:00:00Z', missing: false, needsPresence: false },
      { entityId: 'automation.n_door', kind: 'door', on: false, lastTriggered: null, missing: false, needsPresence: true },
      { entityId: 'automation.n_gone', kind: 'zigbee', on: false, lastTriggered: null, missing: true, needsPresence: false },
    ]);
  });

  test('general automation list leaves notification automations out', () => {
    expect(automations(N, cfg.notifications.map((n) => n.entity)).map((a) => a.entityId)).toEqual(['automation.other']);
  });
});
