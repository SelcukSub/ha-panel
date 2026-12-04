import { getCurrency, intlLocale } from '../i18n';
import type { StatisticsMap } from '../data/source';

export interface DayTotal {
  date: Date;
  /** null when no meter reported a usable value that day (gap, not zero). */
  total: number | null;
  perPlug: Record<string, number>;
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const hourKey = (d: Date) => `${dayKey(d)}-${d.getHours()}`;

// Negative changes are meter resets, not negative use.
function fill(buckets: DayTotal[], key: (d: Date) => string, stats: StatisticsMap, ids: string[]): DayTotal[] {
  const index = new Map(buckets.map((b) => [key(b.date), b]));
  for (const id of ids) {
    for (const p of stats[id] ?? []) {
      const b = index.get(key(new Date(p.start)));
      if (!b || p.change === null || p.change < 0) continue;
      b.perPlug[id] = p.change;
      b.total = (b.total ?? 0) + p.change;
    }
  }
  return buckets;
}

/** Last `days` calendar days ending today. */
export function dailyTotals(stats: StatisticsMap, ids: string[], days: number, now: Date): DayTotal[] {
  const out: DayTotal[] = [];
  for (let i = days - 1; i >= 0; i--) {
    out.push({ date: new Date(now.getFullYear(), now.getMonth(), now.getDate() - i), total: null, perPlug: {} });
  }
  return fill(out, dayKey, stats, ids);
}

export interface HourPower {
  date: Date;
  /** Summed hourly mean power of all plugs in W; null when none reported. */
  watts: number | null;
}

/**
 * Today's completed hours as average power. Energy meters count in 0.01 kWh steps, which turns
 * a steady 36 W into a 0.01/0/0.01 comb per hour; the power sensors' hourly means do not.
 */
export function hourlyPower(stats: StatisticsMap, ids: string[], now: Date): HourPower[] {
  const out: HourPower[] = [];
  for (let h = 0; h < now.getHours(); h++) {
    out.push({ date: new Date(now.getFullYear(), now.getMonth(), now.getDate(), h), watts: null });
  }
  const index = new Map(out.map((b) => [hourKey(b.date), b]));
  for (const id of ids) {
    for (const p of stats[id] ?? []) {
      const b = index.get(hourKey(new Date(p.start)));
      if (!b || typeof p.mean !== 'number') continue;
      b.watts = (b.watts ?? 0) + p.mean;
    }
  }
  return out;
}

const kwh = { format: (v: number) => new Intl.NumberFormat(intlLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v) };
const money = { format: (v: number) => new Intl.NumberFormat(intlLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v) };

export const formatKwh = (v: number | null) => `${v === null ? '—' : kwh.format(v)} kWh`;
export const formatCost = (v: number, price: number) => `${getCurrency()}${money.format(v * price)}`;
