import { comfortLabel, trendPoints, trendRange } from './comfort';

test('humidity comfort bands', () => {
  expect(comfortLabel(null)).toBeNull();
  expect(comfortLabel(28)).toEqual({ label: 'Kuru', ok: false });
  expect(comfortLabel(45)).toEqual({ label: 'Rahat', ok: true });
  expect(comfortLabel(60)).toEqual({ label: 'Rahat', ok: true });
  expect(comfortLabel(72)).toEqual({ label: 'Nemli', ok: false });
});

test('trend points drop empty hours and keep time order', () => {
  expect(trendPoints([
    { start: '2026-09-29T02:00:00.000Z', change: null, mean: 21.2 },
    { start: '2026-09-29T00:00:00.000Z', change: null, mean: 20.5 },
    { start: '2026-09-29T01:00:00.000Z', change: null, mean: null },
  ])).toEqual([
    { t: Date.parse('2026-09-29T00:00:00.000Z'), v: 20.5 },
    { t: Date.parse('2026-09-29T02:00:00.000Z'), v: 21.2 },
  ]);
  expect(trendPoints(undefined)).toEqual([]);
});

test('trend range reports min and max with their times', () => {
  const pts = [{ t: 1, v: 20 }, { t: 2, v: 23.5 }, { t: 3, v: 19.8 }];
  expect(trendRange(pts)).toEqual({ min: { t: 3, v: 19.8 }, max: { t: 2, v: 23.5 } });
  expect(trendRange([])).toBeNull();
});
