import { ambientRooms, ambientSummary } from './ambient';
import { parseConfig } from '../config/load';

const parsed = parseConfig({
  outdoorRooms: ['balcony'],
  rooms: [
    { id: 'salon', name: 'Salon', icon: 'sofa', temperature: 'sensor.st', humidity: 'sensor.sh', climate: ['climate.s'], lights: ['light.a', 'light.b'] },
    { id: 'kitchen', name: 'Mutfak', icon: 'kitchen', temperature: { entity: 'climate.k', attribute: 'current_temperature' } },
    { id: 'office', name: 'Çalışma Odası', icon: 'star' },
    { id: 'balcony', name: 'Balkon', icon: 'leaf', temperature: 'sensor.bt' },
  ],
  persons: ['person.a'],
  shoppingList: 'todo.shop',
  plugs: [{ entity: 'switch.p', name: 'P', power: 'sensor.pw' }, { entity: 'switch.q', name: 'Q', power: 'sensor.qw' }],
});
if (!parsed.ok) throw new Error(parsed.issues.join('\n'));
const config = parsed.config;
const e = (entityId: string, state: string, attributes: Record<string, unknown> = {}) => ({ entityId, state, attributes, lastChanged: '' });
const now = new Date('2026-09-30T18:00:00Z');

const base = {
  'sensor.st': e('sensor.st', '24.6'), 'sensor.sh': e('sensor.sh', '66'),
  'climate.s': e('climate.s', 'heat', { hvac_action: 'heating', temperature: 26 }),
  'climate.k': e('climate.k', 'off', { current_temperature: 25.5 }),
  'sensor.bt': e('sensor.bt', '18'),
  'light.a': e('light.a', 'on'), 'light.b': e('light.b', 'off'),
  'person.a': e('person.a', 'home', { friendly_name: 'Alex' }),
  'todo.shop': e('todo.shop', '3'),
  'sensor.pw': e('sensor.pw', '34.4'), 'sensor.qw': e('sensor.qw', '0'),
  'switch.p': e('switch.p', 'on'), 'switch.q': e('switch.q', 'on'),
};

test('ambient rooms skip sensorless and outdoor rooms and carry heating and comfort', () => {
  expect(ambientRooms(config, base)).toEqual([
    { id: 'salon', name: 'Salon', temperature: 24.6, humidity: 66, heating: true, comfort: { label: 'Nemli', ok: false } },
    { id: 'kitchen', name: 'Mutfak', temperature: 25.5, humidity: null, heating: false, comfort: null },
  ]);
});

test('ambient summary lists only what is worth noticing, without people or sun', () => {
  expect(ambientSummary(config, base, now).map((i) => i.text)).toEqual([
    '1 odada ısıtma', '1 ışık açık', 'Prizler şu an 34 W', 'Alışveriş listesinde 3 ürün',
  ]);
});

test('a quiet home has an empty summary', () => {
  const quiet = { ...base, 'climate.s': e('climate.s', 'off'), 'light.a': e('light.a', 'off'), 'todo.shop': e('todo.shop', '0'), 'sensor.pw': e('sensor.pw', '0') };
  expect(ambientSummary(config, quiet, now)).toEqual([]);
});
