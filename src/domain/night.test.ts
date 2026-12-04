import { isNight, conditionText } from './night';

test('night window wraps around midnight', () => {
  const at = (h: number, m = 0) => new Date(2026, 8, 28, h, m);
  expect(isNight(at(23, 30), '23:00', '06:30')).toBe(true);
  expect(isNight(at(3), '23:00', '06:30')).toBe(true);
  expect(isNight(at(6, 30), '23:00', '06:30')).toBe(false);
  expect(isNight(at(12), '23:00', '06:30')).toBe(false);
  expect(isNight(at(13), '12:00', '14:00')).toBe(true);
});

test('weather conditions read in Turkish', () => {
  expect(conditionText('rainy')).toBe('Yağmurlu');
  expect(conditionText('partlycloudy')).toBe('Parçalı bulutlu');
  expect(conditionText('something-new')).toBe('something-new');
});
