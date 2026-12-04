import type { EntityMap } from '../data/source';
import { weatherNow, windDirection, uvLevel, dailyForecast } from './weather';

const E: EntityMap = {
  'weather.home': { entityId: 'weather.home', state: 'rainy', lastChanged: '', attributes: {
    temperature: 17.3, humidity: 82, uv_index: 0, pressure: 1022, wind_bearing: 21.1, wind_speed: 20.9 } },
};

test('current conditions from the weather entity', () => {
  expect(weatherNow(E, 'weather.home')).toEqual({
    condition: 'rainy', temperature: 17.3, humidity: 82, uv: 0, pressure: 1022, windKmh: 20.9, windFrom: 'Kuzey',
  });
  expect(weatherNow(E, 'weather.none')).toBeNull();
});

test('wind bearing to a Turkish compass point', () => {
  expect(windDirection(0)).toBe('Kuzey');
  expect(windDirection(350)).toBe('Kuzey');
  expect(windDirection(45)).toBe('Kuzeydoğu');
  expect(windDirection(200)).toBe('Güney');
  expect(windDirection(300)).toBe('Kuzeybatı');
  expect(windDirection(null)).toBeNull();
});

test('UV index bands (WHO)', () => {
  expect([0, 3, 6, 8, 11].map(uvLevel)).toEqual(['Düşük', 'Orta', 'Yüksek', 'Çok yüksek', 'Aşırı']);
});

test('daily forecast keeps valid days only', () => {
  const res = { 'weather.home': { forecast: [
    { datetime: '2026-09-30T10:00:00+00:00', condition: 'sunny', temperature: 22, templow: 13, precipitation: 0 },
    { datetime: '2026-10-01T10:00:00+00:00', condition: 'rainy', temperature: 'x' },
  ] } };
  expect(dailyForecast(res, 'weather.home')).toEqual([
    { datetime: '2026-09-30T10:00:00+00:00', condition: 'sunny', high: 22, low: 13, precipitation: 0 },
  ]);
  expect(dailyForecast(null, 'weather.home')).toEqual([]);
});
