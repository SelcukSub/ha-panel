import { vi } from 'vitest';
import { act } from '@testing-library/react';
import { createFixtureSource } from './fixtureSource';
import { useHome } from './store';
import { testEntities } from '../test/fixtures';

beforeEach(() => useHome.setState({ entities: {}, status: 'connecting', error: undefined }));

test('attach copies entities and status from the source', async () => {
  const src = createFixtureSource(testEntities);
  await act(async () => { useHome.getState().attach(src); });
  expect(useHome.getState().status).toBe('connected');
  expect(useHome.getState().entities['light.tv_l'].state).toBe('on');
});

test('status changes propagate (disconnect then reconnect)', async () => {
  const src = createFixtureSource(testEntities);
  await act(async () => { useHome.getState().attach(src); });
  act(() => src.setStatus('disconnected'));
  expect(useHome.getState().status).toBe('disconnected');
  act(() => src.setStatus('connected'));
  expect(useHome.getState().status).toBe('connected');
});

test('call forwards to the source and the fixture applies light toggles', async () => {
  const src = createFixtureSource(testEntities);
  await act(async () => { useHome.getState().attach(src); });
  await act(async () => { await useHome.getState().call({ domain: 'light', service: 'turn_off', entityId: 'light.tv_l' }); });
  expect(src.calls).toHaveLength(1);
  expect(useHome.getState().entities['light.tv_l'].state).toBe('off');
});

test('call rejects while disconnected and does not reach the source', async () => {
  const src = createFixtureSource(testEntities);
  await act(async () => { useHome.getState().attach(src); });
  act(() => src.setStatus('disconnected'));
  await expect(useHome.getState().call({ domain: 'light', service: 'turn_on', entityId: 'light.tv_l' })).rejects.toThrow();
  expect(src.calls).toHaveLength(0);
});

describe('optimistic toggles', () => {
  afterEach(() => vi.useRealTimers());

  test('a toggle shows its new state before HA confirms', async () => {
    const src = createFixtureSource(testEntities, { autoApply: false });
    await act(async () => { useHome.getState().attach(src); });
    void useHome.getState().call({ domain: 'light', service: 'turn_off', entityId: ['light.tv_l'] });
    expect(useHome.getState().entities['light.tv_l'].state).toBe('off');
  });

  test('the optimistic state is dropped once HA reports the same state', async () => {
    const src = createFixtureSource(testEntities, { autoApply: false });
    await act(async () => { useHome.getState().attach(src); });
    void useHome.getState().call({ domain: 'light', service: 'turn_off', entityId: ['light.tv_l'] });
    act(() => src.setEntity({ ...testEntities['light.tv_l'], state: 'off' }));
    act(() => src.setEntity({ ...testEntities['light.tv_l'], state: 'on' }));
    expect(useHome.getState().entities['light.tv_l'].state).toBe('on');
  });

  test('without confirmation the real state comes back after 3 seconds', async () => {
    vi.useFakeTimers();
    const src = createFixtureSource(testEntities, { autoApply: false });
    await act(async () => { useHome.getState().attach(src); });
    void useHome.getState().call({ domain: 'switch', service: 'turn_off', entityId: 'light.tv_l' });
    act(() => { vi.advanceTimersByTime(3000); });
    expect(useHome.getState().entities['light.tv_l'].state).toBe('on');
  });

  test('a failed call reverts immediately', async () => {
    const src = createFixtureSource(testEntities, { autoApply: false });
    src.callService = async () => { throw new Error('boom'); };
    await act(async () => { useHome.getState().attach(src); });
    await act(async () => {
      await useHome.getState().call({ domain: 'light', service: 'turn_off', entityId: ['light.tv_l'] }).catch(() => {});
    });
    expect(useHome.getState().entities['light.tv_l'].state).toBe('on');
  });
});

test('getLogbook passes through to the source and fails while disconnected', async () => {
  const entry = { entityId: 'binary_sensor.salon_w', state: 'on', when: '2026-09-27T10:00:00.000Z' };
  const src = createFixtureSource(testEntities, { logbook: [entry] });
  await act(async () => { useHome.getState().attach(src); });
  await expect(useHome.getState().getLogbook(['binary_sensor.salon_w'], new Date(0))).resolves.toEqual([entry]);
  act(() => src.setStatus('disconnected'));
  await expect(useHome.getState().getLogbook(['x'], new Date(0))).rejects.toThrow();
});

test('media players get optimistic power too', async () => {
  const src = createFixtureSource({ 'media_player.tv': { entityId: 'media_player.tv', state: 'off', attributes: {}, lastChanged: '' } }, { autoApply: false });
  await act(async () => { useHome.getState().attach(src); });
  void useHome.getState().call({ domain: 'media_player', service: 'turn_on', entityId: 'media_player.tv' });
  expect(useHome.getState().entities['media_player.tv'].state).toBe('on');
});

test('media players keep the optimistic state long enough to wake up', async () => {
  vi.useFakeTimers();
  const src = createFixtureSource({ 'media_player.tv': { entityId: 'media_player.tv', state: 'off', attributes: {}, lastChanged: '' } }, { autoApply: false });
  await act(async () => { useHome.getState().attach(src); });
  void useHome.getState().call({ domain: 'media_player', service: 'turn_on', entityId: 'media_player.tv' });
  act(() => { vi.advanceTimersByTime(10_000); });
  expect(useHome.getState().entities['media_player.tv'].state).toBe('on');
  act(() => { vi.advanceTimersByTime(6_000); });
  expect(useHome.getState().entities['media_player.tv'].state).toBe('off');
});

test('responses and statistics pass through and fail while disconnected', async () => {
  const src = createFixtureSource(testEntities, {
    responses: { 'weather.get_forecasts': { 'weather.home': { forecast: [] } } },
    statistics: { 'sensor.e': [{ start: '2026-09-27T00:00:00.000Z', change: 1 }] },
  });
  await act(async () => { useHome.getState().attach(src); });
  await expect(useHome.getState().callServiceWithResponse({ domain: 'weather', service: 'get_forecasts', entityId: 'weather.home' }))
    .resolves.toEqual({ 'weather.home': { forecast: [] } });
  await expect(useHome.getState().getStatistics(['sensor.e'], new Date(0), 'day')).resolves.toHaveProperty('sensor.e');
  act(() => src.setStatus('disconnected'));
  await expect(useHome.getState().getStatistics(['sensor.e'], new Date(0), 'day')).rejects.toThrow();
});

test('a failed command shows a toast', async () => {
  const { useToasts } = await import('../ui/toasts');
  useToasts.setState({ toasts: [] });
  const src = createFixtureSource(testEntities);
  src.callService = async () => { throw new Error('boom'); };
  await act(async () => { useHome.getState().attach(src); });
  await act(async () => { await useHome.getState().call({ domain: 'light', service: 'turn_off', entityId: 'light.tv_l' }).catch(() => {}); });
  expect(useToasts.getState().toasts.map((t) => t.message)).toContain('Komut gönderilemedi');
});
