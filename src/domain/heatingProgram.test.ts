import { heatingProgramState, nextTransition, parseClock, formatMinutes, serviceTime, stepTime, timeBounds } from './heatingProgram';
import type { EntityMap } from '../data/source';

const cfg = {
  dayTemp: 'input_number.day',
  nightTemp: 'input_number.night',
  dayStart: 'input_datetime.day_start',
  nightStart: 'input_datetime.night_start',
  active: 'binary_sensor.is_day',
};
const e = (entityId: string, state: string, attributes: Record<string, unknown> = {}) => ({ entityId, state, attributes, lastChanged: '' });
const entities: EntityMap = {
  'input_number.day': e('input_number.day', '22.0', { min: 5, max: 30, step: 0.5 }),
  'input_number.night': e('input_number.night', '19.0', { min: 5, max: 30, step: 0.5 }),
  'input_datetime.day_start': e('input_datetime.day_start', '07:00:00', { has_date: false, has_time: true }),
  'input_datetime.night_start': e('input_datetime.night_start', '23:30:00', { has_date: false, has_time: true }),
  'binary_sensor.is_day': e('binary_sensor.is_day', 'on'),
};

test('clock strings convert to minutes and back', () => {
  expect(parseClock('07:00:00')).toBe(420);
  expect(parseClock('23:30')).toBe(1410);
  expect(parseClock('unknown')).toBeNull();
  expect(parseClock('25:00:00')).toBeNull();
  expect(formatMinutes(390)).toBe('06:30');
  expect(serviceTime(1350)).toBe('22:30:00');
});

test('time steps snap to the 15 minute grid and never move against the tap', () => {
  expect(stepTime(420, 1, 0, 1395)).toBe(435);
  expect(stepTime(425, 1, 0, 1395)).toBe(435);
  expect(stepTime(425, -1, 0, 1395)).toBe(420);
  expect(stepTime(0, -1, 0, 1395)).toBe(0);
  expect(stepTime(1395, 1, 0, 1395)).toBe(1395);
  // HA already holds day after night: + must not pull the day start back to the bound.
  expect(stepTime(1200, 1, 0, 1080)).toBe(1200);
});

test('day start stays before night start', () => {
  expect(timeBounds('day', 420, 1410)).toEqual({ min: 0, max: 1395 });
  expect(timeBounds('night', 420, 1410)).toEqual({ min: 435, max: 1425 });
  expect(timeBounds('day', null, null)).toEqual({ min: 0, max: 1425 });
});

test('reads every helper with its limits', () => {
  const p = heatingProgramState(entities, cfg);
  expect(p.dayTemp).toMatchObject({ entityId: 'input_number.day', exists: true, available: true, value: 22, min: 5, max: 30, step: 0.5 });
  expect(p.nightTemp.value).toBe(19);
  expect(p.dayStart).toMatchObject({ exists: true, available: true, minutes: 420 });
  expect(p.nightStart.minutes).toBe(1410);
  expect(p.active).toMatchObject({ exists: true, available: true, isDay: true });
});

test('missing or unavailable helpers are reported, not thrown', () => {
  const p = heatingProgramState({ 'binary_sensor.is_day': e('binary_sensor.is_day', 'unavailable') }, cfg);
  expect(p.dayTemp).toMatchObject({ exists: false, available: false, value: null, min: 5, max: 30, step: 0.5 });
  expect(p.dayStart).toMatchObject({ exists: false, minutes: null });
  expect(p.active).toMatchObject({ exists: true, available: false, isDay: null });
  expect(nextTransition(p.active.isDay, { dayTemp: 22, nightTemp: 19, dayStart: 420, nightStart: 1410 })).toBeNull();
});

test('the next transition is the other half of the day', () => {
  const values = { dayTemp: 22, nightTemp: 19, dayStart: 420, nightStart: 1410 };
  expect(nextTransition(true, values)).toEqual({ toDay: false, at: 1410, temp: 19 });
  expect(nextTransition(false, values)).toEqual({ toDay: true, at: 420, temp: 22 });
});
