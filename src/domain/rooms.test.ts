import { roomSummary, openWindows, greetingKey, averageTemperature } from './rooms';
import { testConfig, testEntities as E } from '../test/fixtures';

test('room summary for a lit room with sensors', () => {
  const s = roomSummary(testConfig.rooms[0], E);
  expect(s).toMatchObject({ lightsOn: 2, lit: true, offline: 0, temperature: 24.7, humidity: 54, windowOpen: true, brightnessPct: 75 });
});

test('room summary tolerates missing and unavailable lamps', () => {
  const s = roomSummary(testConfig.rooms[1], E);
  expect(s).toMatchObject({ lightsOn: 0, lit: false, offline: 2, missing: ['light.k_missing'], temperature: 26.3, windowOpen: null });
});

test('room without lights or sensors', () => {
  expect(roomSummary(testConfig.rooms[2], E)).toMatchObject({ lamps: [], lit: false, temperature: null, humidity: null });
});

test('openWindows, average temperature and greeting', () => {
  const all = testConfig.rooms.map((r) => roomSummary(r, E));
  expect(openWindows(all)).toEqual(['Salon']);
  expect(averageTemperature(all, [])).toBe(25.5);
  expect(greetingKey(6)).toBe('morning');
  expect(greetingKey(13)).toBe('afternoon');
  expect(greetingKey(19)).toBe('evening');
  expect(greetingKey(23)).toBe('night');
  expect(greetingKey(3)).toBe('night');
});

test('temperature state tells a missing or offline sensor apart from no sensor', () => {
  const room = testConfig.rooms[0];
  expect(roomSummary(room, E).temperatureState).toBe('ok');
  const { ['sensor.salon_t']: _gone, ...withoutSensor } = E;
  expect(roomSummary(room, withoutSensor).temperatureState).toBe('missing');
  const offline = { ...E, 'sensor.salon_t': { ...E['sensor.salon_t'], state: 'unavailable' } };
  expect(roomSummary(room, offline).temperatureState).toBe('offline');
  expect(roomSummary(testConfig.rooms[2], E).temperatureState).toBe('none');
});

test('hidden entities never become lamps', () => {
  const s = roomSummary(testConfig.rooms[0], E, ['light.tv_r']);
  expect(s.lamps.map((l) => l.entityId)).toEqual(['light.tv_l']);
});
