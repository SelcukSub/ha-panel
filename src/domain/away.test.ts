import { buildAway } from './away';
import { testConfig, testEntities } from '../test/fixtures';
import { parseConfig } from '../config/load';

test('away turns off the lamps that are on and remembers them for undo', () => {
  const a = buildAway(testConfig, testEntities);
  expect(a.calls).toContainEqual({ domain: 'light', service: 'turn_off', entityId: ['light.tv_l', 'light.tv_r'] });
  expect(a.restore).toContainEqual({ domain: 'light', service: 'turn_on', entityId: ['light.tv_l', 'light.tv_r'] });
  expect(a.summary).toContain('2 ışık kapanacak');
});

test('media is turned off and the vacuum starts when docked', () => {
  const cfg = parseConfig({
    rooms: [{ id: 'living', name: 'Salon', icon: 'sofa' }],
    media: [{ entity: 'media_player.tv', name: 'TV' }],
    vacuum: { entity: 'vacuum.r' },
  });
  if (!cfg.ok) throw new Error('bad');
  const e = (id: string, state: string) => ({ entityId: id, state, attributes: {}, lastChanged: '' });
  const a = buildAway(cfg.config, { 'media_player.tv': e('media_player.tv', 'on'), 'vacuum.r': e('vacuum.r', 'docked') });
  expect(a.calls).toEqual([
    { domain: 'media_player', service: 'turn_off', entityId: ['media_player.tv'] },
    { domain: 'vacuum', service: 'start', entityId: 'vacuum.r' },
  ]);
  expect(a.summary).toEqual(['TV kapanacak', 'Süpürge temizliğe başlayacak']);
});

test('nothing to do yields an empty plan', () => {
  const cfg = parseConfig({ rooms: [{ id: 'k', name: 'K', icon: 'star' }] });
  if (!cfg.ok) throw new Error('bad');
  expect(buildAway(cfg.config, {}).calls).toEqual([]);
});
