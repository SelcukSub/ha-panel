import { copy, getLocale, intlLocale } from '../i18n';
const oneDecimal = { format: (v: number) => new Intl.NumberFormat(intlLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v) };

export const formatTemp = (n: number | null) => (n === null ? '—' : `${oneDecimal.format(n)}°`);

export const formatPercent = (n: number | null) => (n === null ? '' : copy.time.percent(Math.round(n)));

export const formatClock = (d: Date) => d.toLocaleTimeString(intlLocale(), { hour: '2-digit', minute: '2-digit', hour12: false });

export const formatDate = (d: Date) => {
  const day = d.toLocaleDateString(intlLocale(), { day: 'numeric', month: 'long' });
  const weekday = d.toLocaleDateString(intlLocale(), { weekday: 'long' });
  // Turkish reads "27 Eylül Pazar", English "Sunday 27 September".
  return getLocale() === 'tr' ? `${day} ${weekday}` : `${weekday} ${day}`;
};

const STALE_AFTER_MIN = 60;

/** How old a reading is, only once it is old enough to matter (≥ 1 hour); null otherwise. */
export function staleness(lastUpdated: string | undefined, now: Date): string | null {
  if (!lastUpdated) return null;
  const minutes = (now.getTime() - Date.parse(lastUpdated)) / 60_000;
  if (!Number.isFinite(minutes) || minutes < STALE_AFTER_MIN) return null;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? copy.time.hoursAgo(hours) : copy.time.daysAgo(Math.floor(hours / 24));
}
