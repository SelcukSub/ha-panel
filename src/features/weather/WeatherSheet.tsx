import { useForecast } from '../../app/useForecast';
import { useHome } from '../../data/store';
import { weatherNow, uvLevel, dailyForecast } from '../../domain/weather';
import { conditionText } from '../../domain/night';
import { formatTemp } from '../../domain/format';
import { Icon } from '../../ui/Icon';
import { copy, intlLocale } from '../../i18n';
import { inShell } from '../../ui/inShell';

const weekday = { format: (v: Date | number) => new Intl.DateTimeFormat(intlLocale(), { weekday: 'long' }).format(v) };
const DAYS_SHOWN = 6;

export function WeatherSheet({ entityId, onClose }: { entityId: string; onClose: () => void }) {
  const entities = useHome((s) => s.entities);
  const now = weatherNow(entities, entityId);
  const days = dailyForecast(useForecast(entityId, 'daily'), entityId).slice(0, DAYS_SHOWN);
  const details: [string, string | null][] = now ? [
    [copy.weather.humidity, now.humidity !== null ? copy.time.percent(Math.round(now.humidity)) : null],
    [now.windFrom ? `${copy.weather.wind} · ${now.windFrom}` : copy.weather.wind, now.windKmh !== null ? copy.weather.windValue(now.windKmh) : null],
    [copy.weather.pressure, now.pressure !== null ? `${Math.round(now.pressure)} hPa` : null],
    [copy.weather.uv, now.uv !== null ? `${Math.round(now.uv)} · ${uvLevel(now.uv)}` : null],
  ] : [];

  return inShell(
    <div className="absolute inset-0 z-[58] flex items-center justify-center bg-black/55" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={copy.weather.title} onClick={(e) => e.stopPropagation()}
        className="flex w-[760px] flex-col gap-5 rounded-[28px] border border-line-3 bg-surface-2 p-6 shadow-[0_20px_60px_rgba(0,0,0,0.6)]">
        <div className="flex items-center gap-5">
          <Icon name="cloud" size={32} className="text-bronze" />
          <div className="flex grow items-baseline gap-4">
            <span className="font-display text-[56px] leading-none">{formatTemp(now?.temperature ?? null)}</span>
            <span className="text-xl font-semibold text-ink-2">{now ? conditionText(now.condition) : copy.common.dash}</span>
          </div>
          <button type="button" aria-label={copy.quick.close} onClick={onClose}
            className="flex size-11 items-center justify-center rounded-xl border border-line-3 text-ink-2"><Icon name="close" size={20} strokeWidth={2} /></button>
        </div>

        {details.length > 0 && (
          <dl className="m-0 grid grid-cols-4 gap-2.5">
            {details.map(([label, value]) => (
              <div key={label} className="flex flex-col gap-1 rounded-2xl border border-line-2 bg-surface px-4 py-3">
                <dt className="text-[13px] text-ink-3">{label}</dt>
                <dd className="m-0 text-[17px] font-bold">{value ?? copy.common.dash}</dd>
              </div>
            ))}
          </dl>
        )}

        {days.length > 0 && (
          <section aria-label={copy.weather.days} className="flex flex-col">
            <h3 className="m-0 mb-1 text-[13px] font-semibold uppercase tracking-[1.4px] text-ink-3">{copy.weather.days}</h3>
            <ul className="m-0 list-none p-0">
              {days.map((d) => (
                <li key={d.datetime} className="grid h-12 grid-cols-[150px_minmax(0,1fr)_90px_110px] items-center border-t border-[#221F1A] text-[16px]">
                  <span className="font-semibold capitalize">
                    {new Date(d.datetime).toDateString() === new Date().toDateString() ? copy.weather.today : weekday.format(new Date(d.datetime))}
                  </span>
                  <span className="truncate text-ink-2">{conditionText(d.condition)}</span>
                  <span className="text-[14px] text-ink-3">{d.precipitation ? copy.weather.rain(d.precipitation) : ''}</span>
                  <span className="text-right font-bold tabular-nums">
                    {formatTemp(d.high)}<span className="font-normal text-ink-3"> / {formatTemp(d.low)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
