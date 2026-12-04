import { formatTemp, formatPercent, formatClock, formatDate, staleness } from './format';

test('formats in Turkish', () => {
  expect(formatTemp(24.7)).toBe('24,7°');
  expect(formatTemp(25)).toBe('25,0°');
  expect(formatTemp(null)).toBe('—');
  expect(formatPercent(54)).toBe('%54');
  expect(formatPercent(null)).toBe('');
  expect(formatClock(new Date(2026, 8, 27, 9, 5))).toBe('09:05');
  expect(formatDate(new Date(2026, 8, 27))).toBe('27 Eylül Pazar');
});

test('staleness is silent under an hour and readable after', () => {
  const now = new Date('2026-09-28T12:00:00Z');
  expect(staleness('2026-09-28T11:30:00Z', now)).toBeNull();
  expect(staleness('2026-09-28T10:45:00Z', now)).toBe('1 sa önce');
  expect(staleness('2026-09-28T09:00:00Z', now)).toBe('3 sa önce');
  expect(staleness('2026-09-26T12:00:00Z', now)).toBe('2 gün önce');
  expect(staleness(undefined, now)).toBeNull();
});
