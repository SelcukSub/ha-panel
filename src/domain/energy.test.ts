import { dailyTotals, hourlyPower, formatKwh, formatCost } from './energy';
import type { StatisticsMap } from '../data/source';

const day = (d: number) => new Date(2026, 8, d).toISOString();

test('daily totals sum plugs, skip missing days and drop negative (meter reset) values', () => {
  const stats: StatisticsMap = {
    'sensor.a': [{ start: day(26), change: 0.4 }, { start: day(27), change: -5 }, { start: day(28), change: 0.1 }],
    'sensor.b': [{ start: day(26), change: 0.1 }, { start: day(28), change: 0.2 }],
  };
  const days = dailyTotals(stats, ['sensor.a', 'sensor.b'], 3, new Date(2026, 8, 28, 20));
  expect(days.map((d) => d.total === null ? null : Math.round(d.total * 100) / 100)).toEqual([0.5, null, 0.3]);
  expect(days[2].perPlug).toEqual({ 'sensor.a': 0.1, 'sensor.b': 0.2 });
});

test('formatting', () => {
  expect(formatKwh(0.4199)).toBe('0,42 kWh');
  expect(formatKwh(null)).toBe('— kWh');
  expect(formatCost(2, 3.5)).toBe('₺7,00');
});

test('hourly power sums plug means for completed hours of today', () => {
  const now = new Date(2026, 8, 30, 3, 20);
  const h = (hour: number, day = 30) => new Date(2026, 8, day, hour).toISOString();
  const hours = hourlyPower({
    'sensor.a': [{ start: h(23, 29), change: null, mean: 99 }, { start: h(0), change: null, mean: 36 }, { start: h(2), change: null, mean: 30 }, { start: h(3), change: null, mean: 5 }],
    'sensor.b': [{ start: h(2), change: null, mean: 12.5 }, { start: h(1), change: null, mean: null }],
  }, ['sensor.a', 'sensor.b'], now);
  expect(hours.map((x) => x.date.getHours())).toEqual([0, 1, 2]);
  expect(hours.map((x) => x.watts)).toEqual([36, null, 42.5]);
});
