import { en } from './en';
import { copy, setLocale, getCurrency } from '.';
import { formatDate, formatPercent, formatTemp, staleness } from '../domain/format';

afterEach(() => setLocale('tr'));

test('english copy pluralises and joins room names', () => {
  expect(en.home.lightsOnInRooms(1)).toBe('Lights on in 1 room');
  expect(en.home.lightsOnInRooms(0)).toBe('All lights off');
  expect(en.home.summary(['Living room', 'Kitchen'], '21.5°', '9.0°')).toBe('Lights on in Living room and Kitchen. 21.5° inside, 9.0° outside.');
  expect(en.security.closedAfter(124)).toBe('Closed after 2 hours 4 minutes');
  expect(en.climate.program.next(false, '22:00', '18.0°')).toBe('night schedule at 22:00 (18.0°)');
});

test('setLocale switches copy, number format, percent and currency', () => {
  setLocale('en');
  expect(copy.nav.home).toBe('Home');
  expect(formatTemp(21.55)).toBe('21.6°');
  expect(formatPercent(55)).toBe('55%');
  expect(getCurrency()).toBe('€');
  expect(formatDate(new Date(2026, 8, 27))).toBe('Sunday 27 September');
  expect(staleness(new Date(Date.now() - 3 * 3600_000).toISOString(), new Date())).toBe('3 h ago');

  setLocale('tr', '₺');
  expect(copy.nav.home).toBe('Ev');
  expect(formatTemp(21.55)).toBe('21,6°');
  expect(formatPercent(55)).toBe('%55');
});

test('a currency from the config wins over the locale default', () => {
  setLocale('en', '$');
  expect(getCurrency()).toBe('$');
});
