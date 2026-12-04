import { vi } from 'vitest';
import { throttle } from './throttle';

test('leading call, at most one per window, trailing call carries the last value', () => {
  vi.useFakeTimers();
  const fn = vi.fn();
  const t = throttle(fn, 250);
  t(1); t(2); t(3);
  expect(fn).toHaveBeenCalledTimes(1);
  expect(fn).toHaveBeenLastCalledWith(1);
  vi.advanceTimersByTime(250);
  expect(fn).toHaveBeenCalledTimes(2);
  expect(fn).toHaveBeenLastCalledWith(3);
  t(4); t.flush();
  expect(fn).toHaveBeenLastCalledWith(4);
  vi.useRealTimers();
});
