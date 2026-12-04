import { useConfig } from '../../app/bootstrap';
import { useNow } from '../../app/useNow';
import { useForecast } from '../../app/useForecast';
import { useHome } from '../../data/store';
import { readNumber } from '../../domain/entities';
import { formatClock, formatDate, formatPercent, formatTemp } from '../../domain/format';
import { roomSummary, openWindows } from '../../domain/rooms';
import { valveState, valveLabels, heatingWithOpenWindow } from '../../domain/climate';
import { isNight, conditionText } from '../../domain/night';
import { Icon } from '../../ui/Icon';
import { nextSunEvent } from '../../domain/sun';
import { ambientRooms, ambientSummary } from '../../domain/ambient';
import { PersonAvatar } from '../../ui/PersonAvatar';
import { presence, presenceFor } from '../../domain/security';
import { copy } from '../../i18n';

interface HourForecast { datetime: string; temperature: number; condition: string }
const HOURS_SHOWN = 6;

function useHourlyForecast(weather: string | undefined): HourForecast[] {
  const res = useForecast(weather, 'hourly');
  return weather ? ((res as Record<string, { forecast?: HourForecast[] }> | null)?.[weather]?.forecast ?? []).slice(0, HOURS_SHOWN) : [];
}

export function Screensaver({ onWake }: { onWake: () => void }) {
  const config = useConfig();
  const entities = useHome((s) => s.entities);
  const now = useNow();
  const hours = useHourlyForecast(config.weather);
  const night = isNight(now, config.screensaver.nightStart, config.screensaver.nightEnd);

  const summaries = config.rooms.map((r) => roomSummary(r, entities, config.hidden, config.labels));
  const windows = openWindows(summaries);
  const heatingOpen = heatingWithOpenWindow(summaries.map((s) => {
    const labels = valveLabels(s.room.climate.length);
    return { name: s.room.name, windowOpen: s.windowOpen, heating: s.room.climate.some((id, i) => valveState(entities, id, s.temperature, labels[i]).heating) };
  }));
  const people = presence(config.persons, entities);
  const rooms = ambientRooms(config, entities);
  const summary = ambientSummary(config, entities, now);
  const sun = nextSunEvent(entities);
  const weather = config.weather ? entities[config.weather] : undefined;
  const outside = config.weather ? readNumber(entities, { entity: config.weather, attribute: 'temperature' }) : null;
  const alert = heatingOpen.length ? copy.climate.warn(heatingOpen) : windows.length ? `${copy.home.windowsOpen(windows.length)} · ${windows.join(', ')}` : null;

  // At night everything is dimmed except the alert, which must stay readable.
  const main = night ? 'text-[#6F685D]' : 'text-ink';
  const soft = night ? 'text-[#4F4A42]' : 'text-ink-2';

  return (
    <div role="dialog" aria-label={copy.screensaver.label} onClick={onWake}
      className="absolute inset-0 z-[60] flex cursor-pointer flex-col justify-between bg-[#070605] px-16 pb-12 pt-14">
      <div className="flex items-start justify-between">
        <div className="flex flex-col gap-2">
          <span data-testid="screensaver-clock" className={`font-display text-[200px] leading-[0.82] ${main}`}>{formatClock(now)}</span>
          <span className={`text-[26px] font-semibold ${soft}`}>
            {formatDate(now)}{sun && ` · ${copy.chips.sun(sun.kind, formatClock(new Date(sun.at)))}`}
          </span>
        </div>
        {weather && (
          <div className={`flex flex-col items-end gap-1 ${main}`}>
            <span className="font-display text-[72px] leading-none">{formatTemp(outside)}</span>
            <span className={`text-xl font-semibold ${soft}`}>{conditionText(weather.state)}</span>
          </div>
        )}
      </div>

      {(rooms.length > 0 || summary.length > 0) && (
        <section aria-label={copy.screensaver.rooms} className="flex flex-col items-center gap-6">
          {rooms.length > 0 && (
            <ul className="m-0 flex list-none justify-center gap-4 p-0">
              {rooms.map((r) => (
                <li key={r.id} data-testid="ambient-room" className="flex w-[210px] flex-col gap-1 rounded-3xl border border-[#1C1A16] px-6 py-4">
                  <span className={`flex items-center gap-2 text-lg font-semibold ${soft}`}>
                    {r.heating && <span className={`size-2 rounded-full ${night ? 'bg-[#7A5A36]' : 'bg-caution'}`} />}
                    {r.name}
                  </span>
                  <span className={`font-display text-[56px] leading-none ${main}`}>{formatTemp(r.temperature)}</span>
                  <span className={`text-base ${soft}`}>
                    {formatPercent(r.humidity)}
                    {r.comfort && <span className={!r.comfort.ok && !night ? 'text-caution' : ''}>{r.humidity !== null ? ' · ' : ''}{r.comfort.label}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {summary.length > 0 && (
            <ul data-testid="ambient-summary" className={`m-0 flex list-none flex-wrap justify-center gap-x-7 gap-y-2 p-0 text-lg font-semibold ${soft}`}>
              {summary.map((i) => (
                <li key={i.id} className="flex items-center gap-2"><Icon name={i.icon} size={20} />{i.text}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      <div className="flex flex-col gap-7">
        {hours.length > 0 && (
          <div className="grid grid-cols-6 gap-3">
            {hours.map((h) => (
              <div key={h.datetime} className={`flex flex-col items-center gap-1 rounded-2xl border border-[#1C1A16] py-3 ${soft}`}>
                <span className="text-sm font-semibold">{formatClock(new Date(h.datetime))}</span>
                <span className={`text-2xl font-bold ${main}`}>{formatTemp(h.temperature)}</span>
                <span className="text-xs">{conditionText(h.condition)}</span>
              </div>
            ))}
          </div>
        )}
        <div className="flex items-center justify-between">
          {alert ? (
            <span className="flex items-center gap-3 rounded-2xl border border-caution-line bg-caution-bg px-5 py-3 text-lg font-semibold text-[#F6D7AE]">
              <Icon name="window" className="text-caution" />{alert}
            </span>
          ) : (
            <span className={`text-lg font-semibold ${soft}`}>{copy.screensaver.allGood}</span>
          )}
          <div className="flex items-center gap-6">
            {people.map((p) => (
              <span key={p.entityId} className={`flex items-center gap-3 ${night ? 'opacity-50' : ''}`}>
                <PersonAvatar person={p} size={36} />
                <span className="flex flex-col">
                  <span className={`text-base font-bold ${main}`}>{p.name}</span>
                  <span className={`text-sm ${soft}`}>{presenceFor(p, now)}</span>
                </span>
              </span>
            ))}
            {people.length === 0 && <span className={`text-sm ${soft}`}>{copy.screensaver.hint}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
