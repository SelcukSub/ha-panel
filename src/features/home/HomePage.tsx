import { useState } from 'react';
import { Link } from 'react-router';
import { buildAway } from '../../domain/away';
import { useToasts } from '../../ui/toasts';
import { AwaySheet } from './AwaySheet';
import { useConfig } from '../../app/bootstrap';
import { Header } from '../../app/Header';
import { useNow } from '../../app/useNow';
import { useControlsEnabled } from '../../app/ConnectionBanner';
import { useHome } from '../../data/store';
import { roomSummary, openWindows, averageTemperature, greetingKey } from '../../domain/rooms';
import { readNumber, isAvailable } from '../../domain/entities';
import { formatTemp } from '../../domain/format';
import { lampCalls } from '../../domain/actions';
import { Icon } from '../../ui/Icon';
import { copy } from '../../i18n';
import { RoomCard, roomNameScale } from './RoomCard';
import { StatusChips, chipClass } from './StatusChips';
import { WeatherSheet } from '../weather/WeatherSheet';
import { conditionText } from '../../domain/night';
import { statusChips } from '../../domain/chips';
import { ShoppingSheet } from '../shopping/ShoppingSheet';

export function HomePage() {
  const config = useConfig();
  const entities = useHome((s) => s.entities);
  const call = useHome((s) => s.call);
  const enabled = useControlsEnabled();
  const now = useNow();

  const summaries = config.rooms.map((r) => roomSummary(r, entities, config.hidden, config.labels));
  const windows = openWindows(summaries);
  const inside = averageTemperature(summaries, config.outdoorRooms);
  const outside = config.weather ? readNumber(entities, { entity: config.weather, attribute: 'temperature' }) : null;
  const litNames = summaries.filter((s) => s.lit).map((s) => s.room.name);
  const readings = config.energy.map((id) => readNumber(entities, id));
  // A partial sum would look like a real total, so any missing meter hides the number.
  const watts = readings.length && readings.every((n) => n !== null) ? Math.round((readings as number[]).reduce((a, b) => a + b, 0)) : null;

  const [awayOpen, setAwayOpen] = useState(false);
  const [shoppingOpen, setShoppingOpen] = useState(false);
  const [weatherOpen, setWeatherOpen] = useState(false);
  const weatherState = config.weather ? entities[config.weather]?.state : undefined;
  const shoppingCount = config.shoppingList ? readNumber(entities, config.shoppingList) : null;
  const pushToast = useToasts((s) => s.push);
  const away = buildAway(config, entities);
  const startAway = () => {
    const plan = away;
    setAwayOpen(false);
    plan.calls.forEach((c) => void call(c).catch(() => {}));
    pushToast({
      message: copy.away.done,
      tone: 'info',
      action: plan.restore.length ? { label: copy.toast.undo, run: () => plan.restore.forEach((c) => void call(c).catch(() => {})) } : undefined,
    }, 10_000);
  };
  const run = (domain: string, service: string, entityId: string) => void call({ domain, service, entityId }).catch(() => {});
  const allOff = () => lampCalls(summaries.flatMap((s) => s.lamps), false).forEach((c) => void call(c).catch(() => {}));
  const routineClass =
    'flex h-[76px] items-center gap-3 rounded-[18px] border border-line-2 bg-surface-2 px-4 text-left text-[15px] font-semibold disabled:opacity-40';

  return (
    <>
      <Header title={copy.greeting[greetingKey(now.getHours())]}
        subtitle={copy.home.summary(litNames, formatTemp(inside), formatTemp(outside))} />
      <StatusChips chips={statusChips(config, entities, now)} leading={config.weather && weatherState && (
        <button type="button" onClick={() => setWeatherOpen(true)} className={`${chipClass} border-line-2 bg-surface-2 text-ink`}>
          <Icon name="cloud" size={18} className="text-bronze" />
          {formatTemp(outside)} · {conditionText(weatherState)}
        </button>
      )} />
      <main className="grid min-h-0 grow grid-cols-[360px_minmax(0,1fr)] gap-7 px-9 pb-7 pt-[18px]">
        <section aria-label={copy.a11y.summary} className="flex min-h-0 flex-col gap-4">

          {windows.length > 0 && (
            <Link to="/security" className="flex items-center gap-4 rounded-[20px] border border-caution-line bg-caution-bg px-[18px] py-4 no-underline">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-[#3D2E1C] text-caution">
                <Icon name="window" />
              </span>
              <span className="flex grow flex-col gap-0.5">
                <span className="text-base font-bold text-[#F6D7AE]">{copy.home.windowsOpen(windows.length)}</span>
                <span className="text-sm text-[#D7BFA0]">{windows.join(', ')}</span>
              </span>
            </Link>
          )}

          <button type="button" disabled={!enabled} onClick={() => setAwayOpen(true)}
            className="flex h-16 items-center justify-center gap-3 rounded-[20px] border border-[#8A6C45] bg-[#221C15] text-[17px] font-bold text-accent disabled:opacity-40">
            <Icon name="door" />{copy.away.button}
          </button>
          <h2 className="mt-1 text-[13px] font-semibold uppercase tracking-[1.4px] text-ink-3">{copy.home.routines}</h2>
          <div className="grid grid-cols-2 gap-2.5">
            {config.routines.map((r) => {
              const [domain, service] = r.service.split('.');
              return (
                <button key={r.label} type="button" disabled={!enabled || !isAvailable(entities[r.target])}
                  title={isAvailable(entities[r.target]) ? undefined : copy.common.notFound}
                  onClick={() => run(domain, service, r.target)} className={routineClass}>
                  <Icon name={r.icon} className="shrink-0 text-bronze" />
                  {r.label}
                </button>
              );
            })}
            <button type="button" disabled={!enabled} onClick={allOff} className={routineClass}>
              <Icon name="power" className="shrink-0 text-bronze" />
              {copy.lights.allOff}
            </button>
            {config.shoppingList && (
              <button type="button" onClick={() => setShoppingOpen(true)} className={routineClass}>
                <Icon name="cart" className="shrink-0 text-bronze" />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate">{copy.shopping.title}</span>
                  <span className="text-[13px] font-normal text-ink-3">{copy.shopping.tile(shoppingCount ?? 0)}</span>
                </span>
              </button>
            )}
          </div>

          <div className="mt-auto flex flex-col gap-1 rounded-2xl border border-line-2 bg-surface-2 px-4 py-3.5">
            <span className="text-[13px] text-ink-3">{copy.home.energyNow}</span>
            <span className="text-xl font-bold">
              {watts !== null ? `${watts} W` : `${copy.common.dash} W`}
            </span>
          </div>
        </section>

        <section aria-label={copy.home.rooms} className="flex min-h-0 flex-col">
          <div className="grid min-h-0 grow grid-cols-3 gap-3.5" style={{ gridTemplateRows: `repeat(${Math.ceil(summaries.length / 3)}, minmax(0, 1fr))` }}>
            {summaries.map((s) => <RoomCard key={s.room.id} summary={s} nameScale={roomNameScale(summaries.map((x) => x.room.name))} />)}
          </div>
        </section>
      </main>
      {weatherOpen && config.weather && <WeatherSheet entityId={config.weather} onClose={() => setWeatherOpen(false)} />}
      {shoppingOpen && config.shoppingList && <ShoppingSheet entityId={config.shoppingList} onClose={() => setShoppingOpen(false)} />}
      {awayOpen && <AwaySheet plan={away} onStart={startAway} onCancel={() => setAwayOpen(false)} />}
    </>
  );
}
