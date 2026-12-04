import { vi } from 'vitest';

const listeners: Record<string, () => void> = {};
const conn = {
  addEventListener: vi.fn((ev: string, cb: () => void) => { listeners[ev] = cb; }),
  close: vi.fn(),
  ping: vi.fn(async () => undefined as unknown),
  reconnect: vi.fn(),
  sendMessagePromise: vi.fn(async (msg: { type: string }): Promise<unknown> => {
    if (msg.type === 'logbook/get_events') return [{ entity_id: 'binary_sensor.door', state: 'on', when: 1790524800 }];
    if (msg.type === 'call_service') return { response: { 'weather.home': { forecast: [{ temperature: 16 }] } } };
    if (msg.type === 'recorder/statistics_during_period') return (msg as unknown as { types: string[] }).types.includes('mean')
      ? { 'sensor.t': [{ start: 1790456400000, mean: 21.4 }, { start: 1790460000000 }] }
      : { 'sensor.e': [{ start: 1790456400000, change: 0.42 }] };
    return null;
  }),
};
vi.mock('home-assistant-js-websocket', () => ({
  createLongLivedTokenAuth: vi.fn(() => ({ kind: 'token' })),
  getAuth: vi.fn(async () => ({ kind: 'oauth' })),
  createConnection: vi.fn(async () => conn),
  subscribeEntities: vi.fn((_c: unknown, cb: (e: unknown) => void) => {
    cb({ 'light.a': { entity_id: 'light.a', state: 'on', attributes: { brightness: 10 }, last_changed: 't', last_updated: 'u' } });
    return () => {};
  }),
  callService: vi.fn(async () => undefined),
  ERR_INVALID_AUTH: 2,
}));

import { callService, createConnection, createLongLivedTokenAuth, getAuth } from 'home-assistant-js-websocket';
import { createHaSource } from './haSource';

test('uses the dev token when given, maps entities, reports status', async () => {
  const src = createHaSource({ hassUrl: 'http://ha:8123', devToken: 'abc' });
  const statuses: string[] = [];
  src.onStatus((s) => statuses.push(s));
  const seen: string[] = [];
  src.subscribeEntities((e) => seen.push(e['light.a'].state));
  await src.connect();
  expect(createLongLivedTokenAuth).toHaveBeenCalledWith('http://ha:8123', 'abc');
  expect(seen).toEqual(['on']);
  listeners['disconnected']();
  listeners['ready']();
  expect(statuses).toEqual(['connecting', 'connected', 'disconnected', 'connected']);
});

test('uses the HA login flow without a token', async () => {
  const src = createHaSource({ hassUrl: 'http://ha:8123' });
  await src.connect();
  expect(getAuth).toHaveBeenCalled();
});

test('callService passes domain, service, data and target', async () => {
  const src = createHaSource({ hassUrl: 'http://ha:8123', devToken: 'abc' });
  await src.connect();
  await src.callService({ domain: 'light', service: 'turn_on', data: { brightness_pct: 40 }, entityId: 'light.a' });
  expect(callService).toHaveBeenCalledWith(conn, 'light', 'turn_on', { brightness_pct: 40 }, { entity_id: 'light.a' });
});

test('keeps retrying the first connection instead of giving up', async () => {
  const src = createHaSource({ hassUrl: 'http://ha:8123', devToken: 'abc' });
  await src.connect();
  expect(createConnection).toHaveBeenLastCalledWith(expect.objectContaining({ setupRetry: -1 }));
});

test('invalid stored auth clears the tokens and restarts the login flow', async () => {
  localStorage.setItem('ha-panel.hass-tokens', '{"access_token":"old"}');
  vi.mocked(createConnection).mockRejectedValueOnce(2);
  vi.mocked(getAuth).mockClear();
  const src = createHaSource({ hassUrl: 'http://ha:8123' });
  await expect(src.connect()).rejects.toBe(2);
  expect(localStorage.getItem('ha-panel.hass-tokens')).toBeNull();
  expect(getAuth).toHaveBeenCalledTimes(2);
});

test('a ping that does not answer forces a reconnect', async () => {
  vi.useFakeTimers();
  const src = createHaSource({ hassUrl: 'http://ha:8123', devToken: 'abc' });
  await src.connect();
  conn.reconnect.mockClear();
  conn.ping.mockImplementationOnce(() => new Promise(() => {}));
  await vi.advanceTimersByTimeAsync(30_000 + 5_000);
  expect(conn.reconnect).toHaveBeenCalledWith(true);
  src.disconnect();
  vi.useRealTimers();
});

test('getLogbook asks HA for the entities since start and maps the entries', async () => {
  const src = createHaSource({ hassUrl: 'http://ha:8123', devToken: 'abc' });
  await src.connect();
  const start = new Date('2026-09-27T00:00:00Z');
  const entries = await src.getLogbook(['binary_sensor.door'], start);
  expect(conn.sendMessagePromise).toHaveBeenCalledWith({ type: 'logbook/get_events', start_time: start.toISOString(), entity_ids: ['binary_sensor.door'] });
  expect(entries).toEqual([{ entityId: 'binary_sensor.door', state: 'on', when: new Date(1790524800 * 1000).toISOString() }]);
});

test('status becomes connected only after the first entity snapshot', async () => {
  const { subscribeEntities } = await import('home-assistant-js-websocket');
  let deliver: ((e: unknown) => void) | undefined;
  vi.mocked(subscribeEntities).mockImplementationOnce((_c: unknown, cb: (e: never) => void) => { deliver = cb as (e: unknown) => void; return () => {}; });
  const src = createHaSource({ hassUrl: 'http://ha:8123', devToken: 'abc' });
  const statuses: string[] = [];
  src.onStatus((s) => statuses.push(s));
  await src.connect();
  expect(statuses.at(-1)).toBe('connecting');
  deliver!({});
  expect(statuses.at(-1)).toBe('connected');
});

test('service calls with a response and statistics go through the socket', async () => {
  const src = createHaSource({ hassUrl: 'http://ha:8123', devToken: 'abc' });
  await src.connect();
  const res = await src.callServiceWithResponse({ domain: 'weather', service: 'get_forecasts', entityId: 'weather.home', data: { type: 'hourly' } });
  expect(conn.sendMessagePromise).toHaveBeenCalledWith({ type: 'call_service', domain: 'weather', service: 'get_forecasts',
    service_data: { type: 'hourly' }, target: { entity_id: 'weather.home' }, return_response: true });
  expect(res).toEqual({ 'weather.home': { forecast: [{ temperature: 16 }] } });
  const start = new Date('2026-09-21T00:00:00Z');
  const stats = await src.getStatistics(['sensor.e'], start, 'day');
  expect(conn.sendMessagePromise).toHaveBeenCalledWith({ type: 'recorder/statistics_during_period', start_time: start.toISOString(),
    statistic_ids: ['sensor.e'], period: 'day', types: ['change'] });
  expect(stats).toEqual({ 'sensor.e': [{ start: new Date(1790456400000).toISOString(), change: 0.42 }] });
});

test('hourly means for sensor trends', async () => {
  const src = createHaSource({ hassUrl: 'http://ha:8123', devToken: 'abc' });
  await src.connect();
  const start = new Date('2026-09-21T00:00:00Z');
  const stats = await src.getStatistics(['sensor.t'], start, 'hour', ['mean']);
  expect(conn.sendMessagePromise).toHaveBeenCalledWith({ type: 'recorder/statistics_during_period', start_time: start.toISOString(),
    statistic_ids: ['sensor.t'], period: 'hour', types: ['mean'] });
  expect(stats['sensor.t']).toEqual([
    { start: new Date(1790456400000).toISOString(), change: null, mean: 21.4 },
    { start: new Date(1790460000000).toISOString(), change: null, mean: null },
  ]);
});

test('entities carry last_updated', async () => {
  const src = createHaSource({ hassUrl: 'http://ha:8123', devToken: 'abc' });
  const seen: string[] = [];
  src.subscribeEntities((e) => seen.push(e['light.a'].lastUpdated ?? ''));
  await src.connect();
  expect(seen[0]).toBe('u');
});
