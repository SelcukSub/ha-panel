import { parseConfig } from '../config/load';
import type { EntityMap } from '../data/source';
import { statusChips } from './chips';

const parsed = parseConfig({
  rooms: [
    { id: 'living', name: 'Salon', icon: 'sofa', lights: [], climate: ['climate.salon'] },
    { id: 'office', name: 'Çalışma Odası', icon: 'star', lights: [], climate: ['climate.office'] },
  ],
  persons: ['person.alex', 'person.sam'],
  vacuum: { entity: 'vacuum.robo', rooms: [] },
  media: [{ entity: 'media_player.tv', name: 'TV' }],
});
if (!parsed.ok) throw new Error(parsed.issues.join('\n'));
const config = parsed.config;
const now = new Date('2026-09-29T10:00:00Z');

const e = (entityId: string, state: string, attributes: Record<string, unknown> = {}) => ({
  entityId, state, attributes, lastChanged: '2026-09-29T08:00:00Z',
});

const quiet: EntityMap = {
  'person.alex': e('person.alex', 'home', { friendly_name: 'Alex Yılmaz' }),
  'person.sam': e('person.sam', 'not_home', { friendly_name: 'Sam' }),
  'climate.salon': e('climate.salon', 'heat', { hvac_action: 'idle' }),
  'climate.office': e('climate.office', 'off', { hvac_action: 'idle' }),
  'vacuum.robo': e('vacuum.robo', 'docked'),
  'media_player.tv': e('media_player.tv', 'off'),
};

const labels = (entities: EntityMap) => statusChips(config, entities, now).map((c) => c.label);

test('a quiet house shows only who is home, by first name', () => {
  expect(labels(quiet)).toEqual(['Alex evde', 'Sam dışarıda']);
});

test('busy devices each add a chip that links to their screen', () => {
  const chips = statusChips(config, {
    ...quiet,
    'climate.salon': e('climate.salon', 'heat', { hvac_action: 'heating' }),
    'climate.office': e('climate.office', 'heat', { hvac_action: 'heating' }),
    'vacuum.robo': e('vacuum.robo', 'cleaning'),
    'media_player.tv': e('media_player.tv', 'on'),
  }, now);
  expect(chips.map((c) => [c.label, c.to])).toEqual([
    ['Alex evde', '/security'],
    ['Sam dışarıda', '/security'],
    ['2 odada ısıtma', '/climate'],
    ['Süpürge: Temizliyor', '/devices'],
    ['TV açık', '/devices'],
  ]);
});

test('a vacuum error is a caution chip', () => {
  const chip = statusChips(config, { ...quiet, 'vacuum.robo': e('vacuum.robo', 'error') }, now).find((c) => c.to === '/devices');
  expect(chip).toMatchObject({ label: 'Süpürge: Hata', tone: 'caution' });
});

test('system issues show a caution chip to the system screen', () => {
  const chip = statusChips(config, {
    ...quiet,
    'update.core': e('update.core', 'on', { installed_version: '1', latest_version: '2' }),
    'media_player.tv': e('media_player.tv', 'unavailable'),
  }, now).at(-1);
  expect(chip).toMatchObject({ label: 'Sistem: 2 uyarı', to: '/system', tone: 'caution' });
});

test('unavailable people are left out rather than shown as away', () => {
  expect(labels({ ...quiet, 'person.sam': e('person.sam', 'unavailable') })).not.toContain('Sam dışarıda');
});

test('the next sunset or sunrise closes the row as a plain chip', () => {
  const chip = statusChips(config, { ...quiet, 'sun.sun': e('sun.sun', 'above_horizon', { next_setting: '2026-09-29T15:48:35+00:00' }) }, now).at(-1);
  expect(chip?.label).toMatch(/^Gün batımı \d\d:\d\d$/);
  expect(chip?.to).toBeUndefined();
});

test('the tv chip names what the renderer plays', () => {
  const withRenderer = parseConfig({ rooms: [{ id: 'salon', name: 'Salon', icon: 'sofa' }], media: [{ entity: 'media_player.tv', name: 'TV', renderer: 'media_player.dlna' }] });
  if (!withRenderer.ok) throw new Error('bad config');
  const chips = statusChips(withRenderer.config, {
    'media_player.tv': e('media_player.tv', 'on'),
    'media_player.dlna': e('media_player.dlna', 'playing', { media_title: 'FIP Jazz' }),
  }, now);
  expect(chips.find((c) => c.to === '/devices')?.label).toBe('TV · FIP Jazz');
});
