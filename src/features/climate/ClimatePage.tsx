import { useEffect, useState } from 'react';
import { useConfig } from '../../app/bootstrap';
import { Header } from '../../app/Header';
import { useControlsEnabled } from '../../app/ConnectionBanner';
import { useHome } from '../../data/store';
import { roomSummary, averageTemperature, type RoomSummary } from '../../domain/rooms';
import { readNumber } from '../../domain/entities';
import { valveState, valveLabels, heatingWithOpenWindow, type ValveMode, type ValveState } from '../../domain/climate';
import { formatTemp, formatPercent } from '../../domain/format';
import { comfortLabel, trendPoints } from '../../domain/comfort';
import type { StatisticsMap } from '../../data/source';
import { Segmented } from '../../ui/Segmented';
import { Stepper } from '../../ui/Stepper';
import { Tabs } from '../../ui/Tabs';
import { Icon } from '../../ui/Icon';
import { copy, intlLocale } from '../../i18n';
import { TrendChart } from './TrendChart';
import { HeatingProgram } from './HeatingProgram';
import { useDebouncedSetter } from './useDebouncedSetter';

const TREND_HOURS = 24;
const TREND_REFRESH_MS = 15 * 60_000;
// Validated with the dataviz palette checker against the #161410 surface.
const TEMP_LINE = '#BF8440';
const HUMIDITY_LINE = '#3A94D6';
// No 'auto': on many Zigbee TRVs it runs the valve's own weekly schedule, which fights the HA heating program.
type SettableMode = Exclude<ValveMode, 'auto' | 'unknown'>;
const modes = (): { value: SettableMode; label: string }[] => [
  { value: 'off', label: copy.climate.modes.off },
  { value: 'heat', label: copy.climate.modes.heat },
];

type View = 'program' | 'valves' | 'trend';

interface RoomClimate {
  summary: RoomSummary;
  valves: ValveState[];
  heating: boolean;
  outdoor: boolean;
}

function valveStatus(v: ValveState): string {
  if (!v.exists) return copy.climate.status.notFound;
  if (!v.available) return copy.climate.status.offline;
  if (v.heating) return copy.climate.status.heating;
  if (v.mode === 'off') return copy.climate.status.off;
  if (v.mode === 'auto') return copy.climate.status.auto;
  return copy.climate.status.idle;
}

function roomStatus(r: RoomClimate): string {
  const parts: string[] = [];
  if (r.summary.temperatureState === 'none') parts.push(copy.common.noSensor);
  else if (r.outdoor) parts.push(copy.climate.outdoorShort);
  else if (r.valves.length === 0) parts.push(copy.climate.noValve.split('.')[0]);
  else if (r.heating) parts.push(copy.climate.status.heating);
  else if (r.valves.every((v) => v.mode === 'off')) parts.push(copy.climate.status.off);
  else parts.push(copy.climate.status.idle);
  if (r.summary.windowOpen) parts.push(copy.climate.windowOpen.toLocaleLowerCase(intlLocale()));
  return parts.join(' · ');
}

function ValveControl({ valve }: { valve: ValveState }) {
  const call = useHome((s) => s.call);
  const enabled = useControlsEnabled();
  const target = useDebouncedSetter(valve.target, (temperature) => ({
    domain: 'climate', service: 'set_temperature', entityId: valve.entityId, data: { temperature },
  }));
  const shown = target.shown;
  const nudge = (delta: number) => {
    const base = shown ?? valve.min;
    target.set(Math.min(valve.max, Math.max(valve.min, Math.round((base + delta) / valve.step) * valve.step)));
  };
  const controllable = enabled && valve.available;
  // A valve left in auto shows that in its status but has no segment selected.
  const mode = valve.mode === 'off' || valve.mode === 'heat' ? valve.mode : null;

  return (
    <div className="flex flex-col gap-3 border-t border-line pt-4">
      <div className="flex items-baseline justify-between">
        <span className="text-base font-bold">{valve.label}</span>
        <span className={`text-sm font-semibold ${valve.heating ? 'text-caution' : !valve.available ? 'text-[#E3A594]' : 'text-ink-3'}`}>
          {valveStatus(valve)}
        </span>
      </div>
      <div className="flex items-center gap-4">
        <div className="grow">
          <Segmented label={copy.climate.modeLabel(valve.label)} value={mode} options={modes()}
            accentValue="heat" disabled={!controllable}
            onChange={(next) => void call({ domain: 'climate', service: 'set_hvac_mode', entityId: valve.entityId, data: { hvac_mode: next } }).catch(() => {})} />
        </div>
        <div className={valve.mode === 'heat' ? '' : 'opacity-40'}>
          <Stepper value={formatTemp(shown)} caption={copy.climate.target} disabled={!controllable || valve.mode !== 'heat'}
            downLabel={copy.climate.lower(valve.label)} upLabel={copy.climate.raise(valve.label)}
            onDown={() => nudge(-valve.step)} onUp={() => nudge(valve.step)} />
        </div>
      </div>
    </div>
  );
}

type TrendLoad = { status: 'loading' } | { status: 'ok'; stats: StatisticsMap } | { status: 'failed' };

/** Hourly means for every plain sensor id; valve-derived temperatures have no statistics of their own. */
function useTrends(ids: string[]): TrendLoad {
  const status = useHome((s) => s.status);
  const getStatistics = useHome((s) => s.getStatistics);
  const idsKey = ids.join(',');
  const [load, setLoad] = useState<TrendLoad>({ status: 'loading' });
  useEffect(() => {
    if (status !== 'connected' || !idsKey) return;
    let alive = true;
    const fetchTrends = () => {
      const start = new Date(Date.now() - TREND_HOURS * 3_600_000);
      start.setMinutes(0, 0, 0);
      getStatistics(idsKey.split(','), start, 'hour', ['mean'])
        .then((stats) => { if (alive) setLoad({ status: 'ok', stats }); })
        .catch(() => { if (alive) setLoad({ status: 'failed' }); });
    };
    fetchTrends();
    const id = setInterval(fetchTrends, TREND_REFRESH_MS);
    return () => { alive = false; clearInterval(id); };
  }, [status, idsKey, getStatistics]);
  return load;
}

const sensorId = (ref: unknown) => (typeof ref === 'string' ? ref : null);

export function ClimatePage() {
  const config = useConfig();
  const entities = useHome((s) => s.entities);
  const call = useHome((s) => s.call);
  const enabled = useControlsEnabled();

  const rooms: RoomClimate[] = config.rooms.map((room) => {
    const summary = roomSummary(room, entities, config.hidden, config.labels);
    const labels = valveLabels(room.climate.length);
    const valves = room.climate.map((id, i) => valveState(entities, id, summary.temperature, labels[i]));
    return { summary, valves, heating: valves.some((v) => v.heating), outdoor: config.outdoorRooms.includes(room.id) };
  });
  const defaultId = (rooms.find((r) => r.valves.length > 0) ?? rooms[0]).summary.room.id;
  const [selectedId, setSelectedId] = useState(defaultId);
  const [view, setView] = useState<View>('program');
  const selected = rooms.find((r) => r.summary.room.id === selectedId) ?? rooms[0];

  const warn = heatingWithOpenWindow(rooms.map((r) => ({ name: r.summary.room.name, windowOpen: r.summary.windowOpen, heating: r.heating })));
  const openWindows = rooms.filter((r) => r.summary.windowOpen).length;
  const heatingRooms = rooms.filter((r) => r.heating).length;
  const inside = averageTemperature(rooms.map((r) => r.summary), config.outdoorRooms);
  const outside = config.weather ? readNumber(entities, { entity: config.weather, attribute: 'temperature' }) : null;
  const allValves = rooms.flatMap((r) => r.valves).filter((v) => v.available).map((v) => v.entityId);

  const trendIds = [...new Set(config.rooms.flatMap((r) => [sensorId(r.temperature), sensorId(r.humidity)]).filter((id): id is string => !!id))];
  const trends = useTrends(trendIds);

  const s = selected.summary;
  const comfort = comfortLabel(s.humidity);
  const tempId = sensorId(s.room.temperature);
  const humidityId = sensorId(s.room.humidity);
  const series = (id: string | null) => (trends.status === 'ok' && id ? trendPoints(trends.stats[id]) : []);
  const source = s.temperatureState === 'none' ? copy.climate.sourceNone
    : typeof s.room.temperature === 'object' ? copy.climate.sourceValve
    : copy.climate.sourceSensor;

  const valves = selected.valves.length > 0
    ? selected.valves.map((v) => <ValveControl key={v.entityId} valve={v} />)
    : <p className="m-0 max-w-[460px] border-t border-line pt-4 text-[15px] leading-normal text-[#B8AE9C]">
        {selected.outdoor ? copy.climate.outdoor : copy.climate.noValve}
      </p>;
  const trend = (tempId || humidityId) && (
    <div role="group" aria-label={copy.climate.trend} className="mt-auto grid min-h-[96px] shrink grow grid-cols-2 gap-6 border-t border-line pt-4">
      {tempId
        ? <TrendChart title={copy.climate.trendTemp} points={series(tempId)} color={TEMP_LINE} format={formatTemp} minSpan={3} status={trends.status} />
        : <span />}
      {humidityId
        ? <TrendChart title={copy.climate.trendHumidity} points={series(humidityId)} color={HUMIDITY_LINE} format={formatPercent} minSpan={15} status={trends.status} />
        : <span />}
    </div>
  );

  // Heated rooms with a program split the card into tabs; everything at once does not fit 1280×800.
  const program = s.room.heatingProgram;
  const views: { value: View; label: string }[] = [
    { value: 'program', label: copy.climate.tabProgram },
    ...(selected.valves.length > 0 ? [{ value: 'valves' as const, label: copy.climate.tabValves(selected.valves.length) }] : []),
    ...(trend ? [{ value: 'trend' as const, label: copy.climate.trend }] : []),
  ];
  const shownView = views.some((v) => v.value === view) ? view : 'program';

  return (
    <>
      <Header title={copy.climate.title} subtitle={copy.climate.subtitle(formatTemp(inside), formatTemp(outside))} />
      <main className="flex min-h-0 grow flex-col gap-4 px-9 pb-7 pt-[18px]">
        <div role="status"
          className={`flex items-center gap-3.5 rounded-[18px] border py-3 pl-[18px] pr-3 transition-colors ${
            warn.length ? 'border-[#7A3F22] bg-[#2A1A12]' : 'border-line bg-surface'}`}>
          <Icon name="window" className={warn.length ? 'text-alert' : 'text-ink-3'} />
          <span className={`grow text-[15px] font-semibold ${warn.length ? 'text-[#F8C4A6]' : 'text-[#DDD5C7]'}`}>
            {warn.length ? copy.climate.warn(warn) : copy.climate.calm(openWindows, heatingRooms)}
          </span>
          <button type="button" disabled={!enabled || allValves.length === 0}
            onClick={() => void call({ domain: 'climate', service: 'set_hvac_mode', entityId: allValves, data: { hvac_mode: 'off' } }).catch(() => {})}
            className="h-11 rounded-[14px] border border-line-3 bg-surface-3 px-[18px] text-sm font-semibold disabled:opacity-40">
            {copy.climate.allOff}
          </button>
        </div>

        <div className="grid min-h-0 grow grid-cols-[380px_minmax(0,1fr)] gap-5">
          <ul aria-label={copy.home.rooms} className="m-0 flex min-h-0 list-none flex-col gap-2 p-0">
            {rooms.map((r) => {
              const isSel = r === selected;
              const noSensor = r.summary.temperature === null;
              return (
                <li key={r.summary.room.id} className="flex grow">
                  <button type="button" aria-pressed={isSel} onClick={() => setSelectedId(r.summary.room.id)}
                    className={`flex min-h-16 grow items-center gap-3.5 rounded-[18px] px-[18px] text-left ${
                      isSel ? 'border-[1.5px] border-[#B08B5C] bg-[#221C15]' : 'border border-line bg-surface'}`}>
                    <span className={`size-2 shrink-0 rounded-full ${r.heating ? 'bg-caution' : noSensor ? 'bg-line-3' : 'bg-[#8C8477]'}`} />
                    <span className="flex min-w-0 grow flex-col gap-0.5">
                      <span className="text-base font-bold">{r.summary.room.name}</span>
                      <span className={`text-[13px] ${r.heating ? 'text-caution' : 'text-ink-3'}`}>{roomStatus(r)}</span>
                    </span>
                    <span className="flex flex-col items-end">
                      <span className={`font-display text-[30px] leading-none ${noSensor ? 'text-[#6F685D]' : ''}`}>{formatTemp(r.summary.temperature)}</span>
                      <span className="text-xs text-ink-3">{formatPercent(r.summary.humidity)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <section aria-label={s.room.name}
            className={`flex min-h-0 flex-col gap-[18px] rounded-[28px] border px-7 py-[26px] transition-colors ${selected.heating ? 'border-[#6A4A26]' : 'border-line bg-surface'}`}
            style={selected.heating ? { background: 'radial-gradient(600px 320px at 30% 0%, rgba(240,160,80,0.20), transparent 70%), #1B1712' } : undefined}>
            <div className="flex items-start justify-between gap-4">
              <div className="flex flex-col gap-2.5">
                <h2 className="text-2xl font-bold">{s.room.name}</h2>
                <div className="flex items-baseline gap-4">
                  <span className={`font-display text-[96px] leading-[0.85] ${s.temperature === null ? 'text-[#6F685D]' : ''}`}>{formatTemp(s.temperature)}</span>
                  <span className="flex flex-col gap-1">
                    <span className="flex items-center gap-2 text-base font-semibold">
                      {s.humidity !== null ? copy.climate.humidity(formatPercent(s.humidity)) : s.temperatureState === 'none' ? copy.common.noSensor : copy.climate.noHumidity}
                      {comfort && (
                        <span data-testid="comfort" className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          comfort.ok ? 'bg-surface-3 text-ink-2' : 'bg-caution-bg text-[#F6D7AE]'}`}>{comfort.label}</span>
                      )}
                    </span>
                    <span className="text-[13px] text-ink-3">{source}</span>
                  </span>
                </div>
              </div>
              {s.windowOpen && (
                <span className="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-caution-bg px-3 text-[13px] font-bold text-[#F6D7AE]">
                  <span className="size-[7px] rounded-full bg-caution" />{copy.climate.windowOpen}
                </span>
              )}
            </div>
            {program ? (
              <>
                <Tabs label={copy.climate.tabs(s.room.name)} value={shownView} tabs={views} onChange={setView} />
                {/* Inside a tab the first block needs no divider; the tab list already separates it from the header. */}
                <div role="tabpanel" aria-label={views.find((v) => v.value === shownView)?.label}
                  className="flex min-h-0 grow flex-col gap-[18px] [&>*:first-child]:border-t-0 [&>*:first-child]:pt-0">
                  {shownView === 'program' && <HeatingProgram key={s.room.id} config={program} />}
                  {shownView === 'valves' && (
                    <>
                      {valves}
                      <p className="m-0 text-[13px] text-ink-3">{copy.climate.manualNote}</p>
                    </>
                  )}
                  {shownView === 'trend' && trend}
                </div>
              </>
            ) : (
              <>
                {valves}
                {trend}
              </>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
