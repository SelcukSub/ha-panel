import { vi } from 'vitest';
import { checkForUpdate, freshUrl, watchForUpdates } from './updates';

test('reports a newer build and ignores the same one or errors', async () => {
  const fetchOk = (build: string) => vi.fn(async () => ({ ok: true, json: async () => ({ build }) }) as unknown as Response);
  await expect(checkForUpdate('a', fetchOk('b'))).resolves.toBe('b');
  await expect(checkForUpdate('a', fetchOk('a'))).resolves.toBeNull();
  await expect(checkForUpdate('a', vi.fn(async () => { throw new Error('offline'); }))).resolves.toBeNull();
});

test('fresh url keeps the route and busts the cache', () => {
  expect(freshUrl({ pathname: '/local/ha-panel/index.html', hash: '#/climate' } as Location, 'b')).toBe('/local/ha-panel/index.html?v=b#/climate');
});

test('an update check runs right at startup, not only on the interval', async () => {
  const replace = vi.fn();
  const fetchFn = vi.fn(async () => ({ ok: true, json: async () => ({ build: 'new' }) }) as unknown as Response);
  const stop = watchForUpdates('old', { fetchFn, replace });
  await vi.waitFor(() => expect(replace).toHaveBeenCalledWith(expect.stringContaining('?v=new')));
  stop();
});
