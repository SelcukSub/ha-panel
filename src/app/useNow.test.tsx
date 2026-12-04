import { renderHook, act } from '@testing-library/react';
import { vi } from 'vitest';
import { useNow } from './useNow';

test('the clock updates exactly on the minute boundary', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 8, 27, 22, 10, 50));
  const { result } = renderHook(() => useNow());
  expect(result.current.getMinutes()).toBe(10);
  act(() => { vi.advanceTimersByTime(10_000); });
  expect(result.current.getMinutes()).toBe(11);
  act(() => { vi.advanceTimersByTime(60_000); });
  expect(result.current.getMinutes()).toBe(12);
  vi.useRealTimers();
});
