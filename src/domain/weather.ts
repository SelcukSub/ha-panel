import type { EntityMap } from '../data/source';
import { isAvailable } from './entities';
import { copy } from '../i18n';

export interface WeatherNow {
  condition: string;
  temperature: number | null;
  humidity: number | null;
  uv: number | null;
  pressure: number | null;
  windKmh: number | null;
  windFrom: string | null;
}

export interface DayForecast { datetime: string; condition: string; high: number; low: number | null; precipitation: number | null }

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export function windDirection(bearing: number | null): string | null {
  if (bearing === null) return null;
  const points = copy.weather.compass;
  return points[Math.round((((bearing % 360) + 360) % 360) / 45) % 8];
}

export function uvLevel(uv: number): string {
  const [low, moderate, high, veryHigh, extreme] = copy.weather.uvLevels;
  return uv < 3 ? low : uv < 6 ? moderate : uv < 8 ? high : uv < 11 ? veryHigh : extreme;
}

export function weatherNow(entities: EntityMap, entityId: string): WeatherNow | null {
  const w = entities[entityId];
  if (!isAvailable(w)) return null;
  const a = w.attributes;
  return {
    condition: w.state,
    temperature: num(a.temperature),
    humidity: num(a.humidity),
    uv: num(a.uv_index),
    pressure: num(a.pressure),
    windKmh: num(a.wind_speed),
    windFrom: windDirection(num(a.wind_bearing)),
  };
}

/** Days from a `weather.get_forecasts` (type daily) response; entries without a high temperature are dropped. */
export function dailyForecast(response: unknown, entityId: string): DayForecast[] {
  const raw = (response as Record<string, { forecast?: unknown }> | null)?.[entityId]?.forecast;
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((d) => {
    const high = num(d?.temperature);
    if (high === null || typeof d.datetime !== 'string') return [];
    return [{ datetime: d.datetime, condition: String(d.condition ?? ''), high, low: num(d.templow), precipitation: num(d.precipitation) }];
  });
}
