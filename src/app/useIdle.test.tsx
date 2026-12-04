import { renderHook, act } from '@testing-library/react';
import { vi } from 'vitest';
import { useIdle } from './useIdle';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

test('becomes idle after the timeout and wakes on activity', () => {
  const { result } = renderHook(() => useIdle(1000));
  expect(result.current.idle).toBe(false);
  act(() => { vi.advanceTimersByTime(1000); });
  expect(result.current.idle).toBe(true);
  act(() => result.current.wake());
  expect(result.current.idle).toBe(false);
});

test('never goes idle while a finger is down (e.g. dragging a slider)', () => {
  const { result } = renderHook(() => useIdle(1000));
  act(() => { document.dispatchEvent(new Event('pointerdown')); });
  act(() => { vi.advanceTimersByTime(5000); });
  expect(result.current.idle).toBe(false);
  act(() => { document.dispatchEvent(new Event('pointerup')); });
  act(() => { vi.advanceTimersByTime(1000); });
  expect(result.current.idle).toBe(true);
});
