import { copy } from '../i18n';

const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** True inside [start, end), where the window may wrap past midnight (23:00–06:30). */
export function isNight(now: Date, start: string, end: string): boolean {
  const t = now.getHours() * 60 + now.getMinutes();
  const s = minutesOf(start);
  const e = minutesOf(end);
  return s <= e ? t >= s && t < e : t >= s || t < e;
}

export const conditionText = (condition: string) => copy.weather.conditions[condition] ?? condition;
