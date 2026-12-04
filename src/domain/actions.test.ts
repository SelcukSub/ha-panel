import { lampCalls } from './actions';
import { lampState } from './entities';
import { testEntities as E } from '../test/fixtures';

test('splits lights and relays and skips unavailable', () => {
  const lamps = ['light.tv_l', 'switch.k_relay', 'light.k_led'].map((id) => lampState(E, id, 'X'));
  expect(lampCalls(lamps, false)).toEqual([{ domain: 'light', service: 'turn_off', entityId: ['light.tv_l', 'light.k_led'] }]);
});

test('relays get a switch call', () => {
  const relay = { ...lampState(E, 'switch.k_relay', 'X'), available: true };
  expect(lampCalls([relay], true)).toEqual([{ domain: 'switch', service: 'turn_on', entityId: ['switch.k_relay'] }]);
});
