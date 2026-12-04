import { readNumber, lampState, isAvailable } from './entities';
import { testEntities as E } from '../test/fixtures';

test('readNumber reads state, attribute, and rejects bad values', () => {
  expect(readNumber(E, 'sensor.salon_t')).toBe(24.7);
  expect(readNumber(E, { entity: 'climate.k', attribute: 'current_temperature' })).toBe(26.3);
  expect(readNumber(E, 'sensor.nope')).toBeNull();
  expect(readNumber({ 's.x': { entityId: 's.x', state: 'unknown', attributes: {}, lastChanged: '' } }, 's.x')).toBeNull();
  expect(readNumber({ 's.x': { entityId: 's.x', state: 'abc', attributes: {}, lastChanged: '' } }, 's.x')).toBeNull();
  expect(readNumber(E, undefined)).toBeNull();
});

test('lampState handles hue, relay, unavailable and missing', () => {
  expect(lampState(E, 'light.tv_r', 'Salon')).toMatchObject({ on: true, dimmable: true, brightnessPct: 50, kelvin: 2700, name: 'Spot 2' });
  expect(lampState(E, 'switch.k_relay', 'Mutfak')).toMatchObject({ available: false, on: false, dimmable: false, name: 'Spot 2' });
  expect(lampState(E, 'light.k_missing', 'Mutfak')).toMatchObject({ exists: false, available: false });
  expect(isAvailable(E['switch.k_relay'])).toBe(false);
});

test('configured labels override lamp names', () => {
  expect(lampState(E, 'light.k_led', 'Mutfak', { 'light.k_led': 'LED şerit' }).name).toBe('LED şerit');
});
