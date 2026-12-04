import { vacuumView, vacuumStartCall, plugView, mediaView, plugTimerCall, tvKeyCall, radioMediaId } from './devices';
import type { EntityMap } from '../data/source';
import type { VacuumConfig } from '../config/schema';

const e = (entityId: string, state: string, attributes: Record<string, unknown> = {}) => ({ entityId, state, attributes, lastChanged: '' });
const cfg: VacuumConfig = {
  entity: 'vacuum.r', name: 'Roborock', mode: 'select.mode', mopAttached: 'binary_sensor.mop', battery: 'sensor.bat',
  lastCleanEnd: 'sensor.end', lastCleanArea: 'sensor.area', lastCleanMinutes: 'sensor.min',
  maintenance: [{ entity: 'sensor.filter', name: 'Filtre' }, { entity: 'sensor.sensor', name: 'Sensör temizliği' }],
  rooms: [{ id: 1, name: 'Salon' }, { id: 2, name: 'Mutfak' }],
};
const E: EntityMap = {
  'vacuum.r': e('vacuum.r', 'docked', { fan_speed: 'quiet', fan_speed_list: ['quiet', 'balanced', 'turbo', 'max'] }),
  'select.mode': e('select.mode', 'vac_and_mop', { options: ['vacuum', 'vac_and_mop', 'mop', 'custom'] }),
  'binary_sensor.mop': e('binary_sensor.mop', 'off'),
  'sensor.bat': e('sensor.bat', '100'),
  'sensor.end': e('sensor.end', '2026-03-14T10:00:00+00:00'),
  'sensor.area': e('sensor.area', '14.7'),
  'sensor.min': e('sensor.min', '19.28'),
  'sensor.filter': e('sensor.filter', '121.6'),
  'sensor.sensor': e('sensor.sensor', '27.2'),
  'switch.p': e('switch.p', 'on'),
  'sensor.pw': e('sensor.pw', '50'),
  'sensor.pe': e('sensor.pe', '12.53'),
  'media_player.tv': e('media_player.tv', 'off', { source_list: ['TV', 'HDMI'] }),
};

test('vacuum view', () => {
  const v = vacuumView(cfg, E);
  expect(v).toMatchObject({ available: true, cleaning: false, battery: 100, mode: 'vac_and_mop', fan: 'quiet', mopWarn: true });
  expect(v.statusText).toBe('İstasyonda · şarj dolu');
  expect(v.lastClean).toBe('14 Mart · 19 dk · 14,7 m²');
  expect(v.maintenance).toEqual({ name: 'Sensör temizliği', hours: 27 });
});

test('no mop warning in vacuum-only mode', () => {
  expect(vacuumView(cfg, { ...E, 'select.mode': e('select.mode', 'vacuum') }).mopWarn).toBe(false);
});

test('start call: whole home vs selected rooms', () => {
  expect(vacuumStartCall(cfg, [])).toEqual({ domain: 'vacuum', service: 'start', entityId: 'vacuum.r' });
  expect(vacuumStartCall(cfg, [1, 2])).toEqual({
    domain: 'vacuum', service: 'send_command', entityId: 'vacuum.r',
    data: { command: 'app_segment_clean', params: [{ segments: [1, 2], repeat: 1 }] },
  });
});

test('plug and media views', () => {
  expect(plugView({ entity: 'switch.p', name: 'Salon', power: 'sensor.pw', energy: 'sensor.pe' }, E))
    .toEqual({ entityId: 'switch.p', name: 'Salon', available: true, on: true, watts: 50, kwh: 12.53, timer: null, offAt: null });
  expect(mediaView({ entity: 'media_player.tv', name: 'TV' }, E)).toMatchObject({ available: true, on: false, sources: ['TV', 'HDMI'] });
});

test('plug timer: off time from the countdown, only while it runs', () => {
  const now = new Date('2026-09-29T10:00:00Z');
  const cd = (state: string, lastChanged: string) => ({ entityId: 'number.cd', state, attributes: {}, lastChanged });
  const view = (countdown: ReturnType<typeof cd>) =>
    plugView({ entity: 'switch.p', name: 'Salon', countdown: 'number.cd' }, { ...E, 'number.cd': countdown }, now);
  expect(view(cd('1800', '2026-09-29T09:50:00Z'))).toMatchObject({ timer: 'number.cd', offAt: '2026-09-29T10:20:00.000Z' });
  expect(view(cd('0', '2026-09-29T09:50:00Z')).offAt).toBeNull();
  expect(view(cd('600', '2026-09-29T09:00:00Z')).offAt).toBeNull();
  expect(plugTimerCall('number.cd', 3600)).toEqual({ domain: 'number', service: 'set_value', entityId: 'number.cd', data: { value: 3600 } });
});

test('renderer state gives now playing only while it plays', () => {
  const cfg = { entity: 'media_player.tv', name: 'TV', renderer: 'media_player.dlna' };
  const ent = (state: string, attributes: Record<string, unknown> = {}) => ({ entityId: 'media_player.dlna', state, attributes, lastChanged: '' });
  expect(mediaView(cfg, { 'media_player.dlna': ent('unavailable') })).toMatchObject({ rendererReady: false, nowPlaying: null });
  expect(mediaView(cfg, { 'media_player.dlna': ent('idle') })).toMatchObject({ rendererReady: true, nowPlaying: null });
  expect(mediaView(cfg, { 'media_player.dlna': ent('playing', { media_title: ' FIP Jazz ' }) })).toMatchObject({ nowPlaying: 'FIP Jazz' });
  expect(mediaView({ entity: 'media_player.tv', name: 'TV' }, {})).toMatchObject({ rendererReady: false, nowPlaying: null });
});

test('tv keys and radio ids map to HA calls', () => {
  expect(tvKeyCall('remote.tv', 'chUp')).toEqual({ domain: 'remote', service: 'send_command', entityId: 'remote.tv', data: { command: 'KEY_CHUP' } });
  expect(radioMediaId('abc')).toBe('media-source://radio_browser/abc');
});
