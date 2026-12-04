import { useEffect, useState, type PointerEvent } from 'react';
import { useConfig } from '../../app/bootstrap';
import { Header } from '../../app/Header';
import { useHome } from '../../data/store';
import type { StatisticsMap } from '../../data/source';
import { readNumber } from '../../domain/entities';
import { dailyTotals, hourlyPower, formatKwh, formatCost, type DayTotal } from '../../domain/energy';
import { formatClock } from '../../domain/format';
import { Segmented } from '../../ui/Segmented';
import { copy, intlLocale } from '../../i18n';

const DAYS = 7;
const REFRESH_MS = 15 * 60_000;
// Validated against the #161410 surface (dataviz validator: lightness band, chroma, contrast).
const BAR = '#BF8440';
const CHART_H = 220;

type Load = { status: 'loading' } | { status: 'ok'; daily: StatisticsMap; hourly: StatisticsMap } | { status: 'failed' };
type Range = 'week' | 'today';
const ranges = (): { value: Range; label: string }[] => [
  { value: 'week', label: copy.energy.rangeWeek },
  { value: 'today', label: copy.energy.rangeToday },
];
// Hour labels under the bars; every hour would not fit 24 columns.
const HOUR_LABEL_EVERY = 3;

const weekday = (d: Date) => d.toLocaleDateString(intlLocale(), { weekday: 'short' });
const longDay = (d: Date) => d.toLocaleDateString(intlLocale(), { weekday: 'long', day: 'numeric', month: 'long' });
interface Bar { key: string; value: number | null; label: string; tick: string; text: string }

const hourSpan = (d: Date) => copy.energy.hourSpan(formatClock(d), formatClock(new Date(d.getTime() + 3_600_000)));

function Tile({ label, value, sub, testId }: { label: string; value: string; sub?: string; testId?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-3xl border border-line bg-surface px-6 py-5">
      <span className="text-[13px] font-semibold uppercase tracking-[1.2px] text-ink-3">{label}</span>
      <span data-testid={testId} className="font-display text-[44px] leading-none">{value}</span>
      {sub && <span className="text-sm text-ink-2">{sub}</span>}
    </div>
  );
}

export function EnergyPage() {
  const config = useConfig();
  const entities = useHome((s) => s.entities);
  const status = useHome((s) => s.status);
  const getStatistics = useHome((s) => s.getStatistics);
  const ids = config.plugs.map((p) => p.energy).filter((id): id is string => !!id);
  const powerIds = config.plugs.map((p) => p.power).filter((id): id is string => !!id);
  const idsKey = ids.join(',');
  const powerKey = powerIds.join(',');
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [range, setRange] = useState<Range>('week');
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    if (status !== 'connected' || !idsKey) return;
    let alive = true;
    const fetchStats = () => {
      const now = new Date();
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (DAYS - 1));
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      Promise.all([
        getStatistics(idsKey.split(','), start, 'day'),
        powerKey ? getStatistics(powerKey.split(','), midnight, 'hour', ['mean']) : Promise.resolve({}),
      ])
        .then(([daily, hourly]) => { if (alive) setLoad({ status: 'ok', daily, hourly }); })
        .catch(() => { if (alive) setLoad({ status: 'failed' }); });
    };
    fetchStats();
    const id = setInterval(fetchStats, REFRESH_MS);
    return () => { alive = false; clearInterval(id); };
  }, [status, idsKey, powerKey, getStatistics]);

  const days: DayTotal[] = load.status === 'ok' ? dailyTotals(load.daily, ids, DAYS, new Date()) : [];
  const hours = load.status === 'ok' ? hourlyPower(load.hourly, powerIds, new Date()) : [];
  const noData = (v: number | null, fmt: (n: number) => string) => (v === null ? copy.energy.noData : fmt(v));
  const bars: Bar[] = range === 'week'
    ? days.map((d) => ({ key: d.date.toISOString(), value: d.total, label: longDay(d.date), tick: weekday(d.date), text: noData(d.total, formatKwh) }))
    : hours.map((h, i) => ({
        key: h.date.toISOString(), value: h.watts, label: hourSpan(h.date),
        tick: i % HOUR_LABEL_EVERY === 0 ? String(h.date.getHours()).padStart(2, '0') : '',
        text: noData(h.watts, (w) => copy.energy.hourAverage(Math.round(w))),
      }));
  const today = days.at(-1)?.total ?? null;
  const week = days.reduce((s, d) => s + (d.total ?? 0), 0);
  const watts = config.plugs.map((p) => readNumber(entities, p.power));
  const liveW = watts.every((w) => w !== null) && watts.length ? `${Math.round((watts as number[]).reduce((a, b) => a + b, 0))} W` : `${copy.common.dash} W`;
  const max = Math.max(0.01, ...bars.map((b) => b.value ?? 0));
  const shown = selected !== null && selected < bars.length ? selected : bars.length - 1;
  const sel = bars[shown];
  const rangeLabel = range === 'week' ? copy.energy.rangeWeek : copy.energy.rangeToday;
  // Dragging across the chart selects bars too; hour bars are too narrow to aim at one by one.
  const pick = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && !e.buttons) return;
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - box.left) / box.width) * bars.length);
    if (i >= 0 && i < bars.length) setSelected(i);
  };

  // Plug kWh for today comes from the day meter: exact, unlike summing hourly power.
  const periodDays = range === 'week' ? days : days.slice(-1);
  const perPlug = config.plugs
    .filter((p) => p.energy)
    .map((p) => ({ name: p.name, watts: readNumber(entities, p.power), kwh: periodDays.reduce((s, d) => s + (d.perPlug[p.energy!] ?? 0), 0) }))
    .sort((a, b) => b.kwh - a.kwh);
  const plugMax = Math.max(0.01, ...perPlug.map((p) => p.kwh));

  return (
    <>
      <Header title={copy.energy.title} subtitle={copy.energy.subtitle(liveW, formatKwh(today))} />
      <main className="flex min-h-0 grow flex-col gap-4 px-9 pb-7 pt-[18px]">
        <div className="grid grid-cols-3 gap-4">
          <Tile label={copy.energy.today} value={formatKwh(today)} sub={today !== null ? formatCost(today, config.energyPrice) : undefined} testId="today-kwh" />
          <div className="flex flex-col gap-1 rounded-3xl border border-line bg-surface px-6 py-5">
            <span className="text-[13px] font-semibold uppercase tracking-[1.2px] text-ink-3">{copy.energy.week}</span>
            <span data-testid="week-kwh" className="font-display text-[44px] leading-none">{formatKwh(load.status === 'ok' ? week : null)}</span>
            <span data-testid="week-cost" className="text-sm text-ink-2">{load.status === 'ok' ? formatCost(week, config.energyPrice) : ' '}</span>
          </div>
          <Tile label={copy.energy.now} value={liveW} sub={copy.energy.estimate(config.energyPrice.toLocaleString(intlLocale()))} />
        </div>

        <div className="grid min-h-0 grow grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-4">
          <section aria-label={range === 'week' ? copy.energy.daily : copy.energy.hourly} className="flex flex-col rounded-3xl border border-line bg-surface px-6 py-5">
            <div className="flex items-center justify-between gap-4">
              <h2 className="m-0 text-[13px] font-semibold uppercase tracking-[1.4px] text-ink-3">{range === 'week' ? copy.energy.daily : copy.energy.hourly}</h2>
              <div className="w-[220px]">
                <Segmented label={copy.energy.range} value={range} options={ranges()} onChange={(r) => { setRange(r); setSelected(null); }} />
              </div>
            </div>
            {sel && (
              <span data-testid="selected-day" className="mt-2 text-sm text-ink-2">
                {sel.label} · <b className="text-ink">{sel.text}</b>
              </span>
            )}
            {load.status === 'failed' && <p className="m-0 mt-4 text-sm text-ink-3">{copy.energy.unavailable}</p>}
            {load.status === 'loading' && <p className="m-0 mt-4 text-sm text-ink-3">{copy.energy.loading}</p>}
            {load.status === 'ok' && bars.length === 0 && <p className="m-0 mt-4 text-sm text-ink-3">{copy.energy.noHoursYet}</p>}
            {load.status === 'ok' && bars.length > 0 && (
              <div className={`mt-auto grid touch-none items-end ${range === 'week' ? 'gap-3' : 'gap-1'}`}
                style={{ height: CHART_H + 44, gridTemplateColumns: `repeat(${range === 'week' ? DAYS : 24}, minmax(0, 1fr))` }}
                onPointerDown={pick} onPointerMove={pick}>
                {bars.map((d, i) => {
                  const h = d.value === null ? 0 : Math.max(4, (d.value / max) * CHART_H);
                  const isSel = i === shown;
                  return (
                    <button key={d.key} type="button" onClick={() => setSelected(i)}
                      aria-label={`${d.label}: ${d.text}`}
                      aria-pressed={isSel}
                      className="flex h-full min-w-0 flex-col items-center justify-end gap-2 rounded-xl">
                      <span className="flex w-full grow items-end justify-center">
                        {d.value === null
                          ? <span className={`h-1 rounded-full bg-line-2 ${range === 'week' ? 'w-3/5' : 'w-4/5'}`} />
                          : <span className={`rounded-t-[4px] ${range === 'week' ? 'w-3/5' : 'w-4/5'}`}
                              style={{ height: h, background: BAR, opacity: isSel ? 1 : 0.55, boxShadow: isSel ? '0 0 0 2px #161410, 0 0 0 3px #E3C49A' : undefined }} />}
                      </span>
                      <span className={`h-5 text-[13px] font-semibold ${isSel ? 'text-ink' : 'text-ink-3'}`}>{d.tick}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <section aria-label={copy.energy.byPlug(rangeLabel)} className="flex flex-col rounded-3xl border border-line bg-surface px-6 py-5">
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h2 className="m-0 text-[13px] font-semibold uppercase tracking-[1.4px] text-ink-3">{copy.energy.byPlug(rangeLabel)}</h2>
              <span className="text-xs font-semibold uppercase tracking-[1.2px] text-ink-3">{copy.energy.liveColumn}</span>
            </div>
            {perPlug.map((p) => (
              <div key={p.name} data-testid="plug-row" className="flex flex-col gap-1.5 border-t border-[#221F1A] py-3">
                <div className="flex items-baseline gap-3 text-[15px]">
                  <span className="grow truncate font-semibold">{p.name}</span>
                  <span className="tabular-nums text-ink-2">{formatKwh(p.kwh)}</span>
                  <span className="w-16 text-right font-bold tabular-nums">{p.watts === null ? copy.common.dash : `${Math.round(p.watts)} W`}</span>
                </div>
                <span className="h-1.5 rounded-full bg-[#2A251E]">
                  <span className="block h-1.5 rounded-full" style={{ width: `${(p.kwh / plugMax) * 100}%`, background: BAR }} />
                </span>
              </div>
            ))}
          </section>
        </div>
      </main>
    </>
  );
}
