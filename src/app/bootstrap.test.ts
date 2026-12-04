import { resolveHassUrl } from './bootstrap';

test('uses dev url when present, otherwise the page origin', () => {
  expect(resolveHassUrl({ origin: 'http://homeassistant.local:8123' } as Location, undefined)).toBe('http://homeassistant.local:8123');
  expect(resolveHassUrl({ origin: 'http://localhost:5173' } as Location, 'http://homeassistant.local:8123')).toBe('http://homeassistant.local:8123');
});
