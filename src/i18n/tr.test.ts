import { tr, atClock } from './tr';

test('pluralised helpers produce Turkish sentences', () => {
  expect(tr.home.lightsOnInRooms(2)).toBe('2 odada ışık açık');
  expect(tr.home.lightsOnInRooms(0)).toBe('Tüm ışıklar kapalı');
  expect(tr.room.lampsOn(1, 2)).toBe('1/2 lamba açık');
  expect(tr.lights.summary(5, 3, 2)).toBe('5 ışık açık · 3 odada · 2 lamba çevrimdışı');
  expect(tr.lights.summary(0, 0, 0)).toBe('Tüm ışıklar kapalı');
  expect(tr.home.summary(['Salon', 'Mutfak'], '24,7°', '18,9°')).toBe('Salon ve Mutfak: ışıklar açık. İçerisi 24,7°, dışarısı 18,9°.');
  expect(tr.home.summary([], '24,7°', '—')).toBe('Tüm ışıklar kapalı. İçerisi 24,7°, dışarısı —.');
});

test('durations over an hour read as hours and minutes', () => {
  expect(tr.security.closedAfter(124)).toBe('2 saat 4 dakika sonra kapandı');
  expect(tr.security.closedAfter(60)).toBe('1 saat sonra kapandı');
  expect(tr.security.closedAfter(5)).toBe('5 dakika sonra kapandı');
});

test('clock times get the locative suffix they are read with', () => {
  expect(atClock('23:00')).toBe("23:00'te");
  expect(atClock('07:00')).toBe("07:00'de");
  expect(atClock('06:30')).toBe("06:30'da");
  expect(atClock('22:30')).toBe("22:30'da");
  expect(atClock('07:15')).toBe("07:15'te");
  expect(atClock('06:45')).toBe("06:45'te");
  expect(atClock('10:00')).toBe("10:00'da");
  expect(atClock('20:00')).toBe("20:00'de");
  expect(atClock('09:00')).toBe("09:00'da");
  expect(atClock('00:00')).toBe("00:00'da");
});
