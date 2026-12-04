import type { StatPoint } from '../data/source';
import { copy } from '../i18n';

export interface TrendPoint { t: number; v: number }

/** Indoor relative humidity band: 30–60 % is comfortable. */
export function comfortLabel(humidity: number | null): { label: string; ok: boolean } | null {
  if (humidity === null) return null;
  if (humidity < 30) return { label: copy.climate.comfort.dry, ok: false };
  if (humidity > 60) return { label: copy.climate.comfort.humid, ok: false };
  return { label: copy.climate.comfort.ok, ok: true };
}

export function trendPoints(points: StatPoint[] | undefined): TrendPoint[] {
  return (points ?? [])
    .flatMap((p) => (typeof p.mean === 'number' ? [{ t: Date.parse(p.start), v: p.mean }] : []))
    .sort((a, b) => a.t - b.t);
}

export function trendRange(points: TrendPoint[]): { min: TrendPoint; max: TrendPoint } | null {
  if (!points.length) return null;
  return points.reduce(
    (acc, p) => ({ min: p.v < acc.min.v ? p : acc.min, max: p.v > acc.max.v ? p : acc.max }),
    { min: points[0], max: points[0] },
  );
}
