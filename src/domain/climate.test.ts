import { valveState, valveLabels, heatingWithOpenWindow } from './climate';
import type { EntityMap } from '../data/source';

const v = (state: string, attributes: Record<string, unknown>) => ({ entityId: 'climate.v', state, attributes, lastChanged: '' });

test('heating follows hvac_action when HA reports it', () => {
  const E: EntityMap = { 'climate.v': v('heat', { temperature: 10, current_temperature: 24, hvac_action: 'heating', min_temp: 4, max_temp: 35, target_temp_step: 0.5 }) };
  expect(valveState(E, 'climate.v', 24.6, 'Kalorifer')).toMatchObject({ mode: 'heat', target: 10, heating: true, min: 4, max: 35, step: 0.5 });
  E['climate.v'] = v('heat', { temperature: 30, hvac_action: 'idle' });
  expect(valveState(E, 'climate.v', 24.6, 'K').heating).toBe(false);
});

test('without hvac_action heating means heat mode with target above room', () => {
  const E: EntityMap = { 'climate.v': v('heat', { temperature: 26 }) };
  expect(valveState(E, 'climate.v', 24.6, 'K').heating).toBe(true);
  expect(valveState(E, 'climate.v', 27, 'K').heating).toBe(false);
  expect(valveState(E, 'climate.v', null, 'K').heating).toBe(false);
});

test('missing and unavailable valves', () => {
  expect(valveState({}, 'climate.v', 20, 'K')).toMatchObject({ exists: false, available: false, mode: 'unknown' });
  expect(valveState({ 'climate.v': v('unavailable', {}) }, 'climate.v', 20, 'K')).toMatchObject({ exists: true, available: false });
});

test('labels', () => {
  expect(valveLabels(1)).toEqual(['Kalorifer']);
  expect(valveLabels(2)).toEqual(['Kalorifer · 1', 'Kalorifer · 2']);
});

test('heating rooms with an open window', () => {
  expect(heatingWithOpenWindow([
    { name: 'Salon', windowOpen: true, heating: true },
    { name: 'Mutfak', windowOpen: true, heating: false },
    { name: 'Yatak', windowOpen: false, heating: true },
  ])).toEqual(['Salon']);
});
