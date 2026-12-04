import { Link, useParams } from 'react-router';
import { useConfig } from '../../app/bootstrap';
import { Header } from '../../app/Header';
import { useControlsEnabled } from '../../app/ConnectionBanner';
import { lampCalls } from '../../domain/actions';
import { formatTemp, formatPercent } from '../../domain/format';
import { Slider } from '../../ui/Slider';
import { Toggle } from '../../ui/Toggle';
import { Icon } from '../../ui/Icon';
import { copy } from '../../i18n';
import { useRoomLights } from './useRoomLights';

export function RoomPage() {
  const { id } = useParams();
  const config = useConfig();
  const enabled = useControlsEnabled();
  const room = config.rooms.find((r) => r.id === id);
  const lights = useRoomLights(room);

  if (!room || !lights) return <Header title={copy.common.notFound} left={<BackLink />} />;

  const { s, dimmable, bri, kelvin, rgb, onBri, onK, commit, scenes, fire } = lights;
  const glow = s.lit ? 0.08 + 0.3 * (bri / 100) : 0;

  return (
    <div className="flex min-h-0 grow flex-col transition-[background] duration-500"
      style={{ background: `radial-gradient(900px 520px at 30% 10%, rgba(${rgb},${(glow * 0.45).toFixed(3)}), transparent 65%)` }}>
      <Header left={<BackLink />} title={room.name}
        subtitle={
          <>
            {formatTemp(s.temperature)}
            {s.humidity !== null && copy.home.humidity(formatPercent(s.humidity))}
            {s.windowOpen && <span className="font-semibold text-caution">{copy.home.windowOpen}</span>}
          </>
        } />
      <main className="grid min-h-0 grow grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-6 px-9 pb-7 pt-5">
        <section aria-label={copy.room.lights} className="flex min-h-0 flex-col gap-5">
          <div className={`flex flex-col gap-6 rounded-[28px] border p-[26px] transition-colors ${s.lit ? 'border-lit-line' : 'border-line'}`}
            style={{ background: `radial-gradient(520px 300px at 20% 0%, rgba(${rgb},${glow.toFixed(3)}), transparent 70%), #1B1813` }}>
            <div className="flex items-center justify-between">
              <div className="flex flex-col gap-1">
                <h2 className="text-[22px] font-bold">{copy.room.lights}</h2>
                <span className={`text-[15px] font-semibold ${s.lit ? 'text-accent' : 'text-ink-3'}`}>
                  {s.lit ? copy.room.lampsOn(s.lightsOn, s.lamps.length) : copy.common.off}
                </span>
              </div>
              <button type="button" disabled={!enabled} onClick={() => fire(lampCalls(s.lamps, !s.lit))}
                aria-label={copy.home.roomPower(room.name, s.lit)}
                className="flex size-[68px] items-center justify-center rounded-full disabled:opacity-40"
                style={s.lit
                  ? { background: `rgb(${rgb})`, color: '#2A1F12' }
                  : { background: '#221F1A', border: '1px solid #3A352D', color: '#B8AE9C' }}>
                <Icon name="power" size={26} strokeWidth={2} />
              </button>
            </div>
            {dimmable.length > 0 && (
              <div className={`flex flex-col gap-6 transition-opacity ${s.lit ? '' : 'opacity-40'}`}>
                <div className="flex flex-col gap-2.5">
                  <span className="flex justify-between text-[15px] text-ink-2">{copy.room.brightness}<b className="text-ink">{copy.time.percent(bri)}</b></span>
                  <Slider label={copy.room.brightness} value={bri} min={1} max={100} disabled={!enabled} onChange={onBri} onCommit={commit}
                    trackStyle={{ background: `linear-gradient(90deg, rgba(${rgb},0.95) ${bri}%, #2A251E ${bri}%)` }} />
                </div>
                <div className="flex flex-col gap-2.5">
                  <span className="flex justify-between text-[15px] text-ink-2">
                    {copy.room.colorTemp}<b className="text-ink">{kelvin}K · {copy.room.kelvinName(kelvin)}</b>
                  </span>
                  <Slider label={copy.room.colorTemp} value={kelvin} min={2200} max={6500} step={50} disabled={!enabled} onChange={onK} onCommit={commit}
                    trackStyle={{ background: 'linear-gradient(90deg, #FFA75A, #FFD6A0 35%, #FFF4E4 60%, #E6EEFF)' }} />
                </div>
              </div>
            )}
          </div>

          {scenes.length > 0 && (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-baseline justify-between">
                <h2 className="text-[13px] font-semibold uppercase tracking-[1.4px] text-ink-3">{copy.room.scenes}</h2>
                <span className="text-[13px] text-[#8C8477]">{copy.room.scenesHint}</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {scenes.map((sc) => (
                  <button key={sc.entityId} type="button" disabled={!enabled}
                    onClick={() => fire([{ domain: 'scene', service: 'turn_on', entityId: sc.entityId }])}
                    className="flex h-[84px] items-center gap-3.5 rounded-[20px] border border-line-2 bg-surface-2 px-[18px] text-left text-base font-bold disabled:opacity-40">
                    <span className="size-11 shrink-0 rounded-[14px] bg-gradient-to-br from-[#FFD6A0] to-[#C98B52]" />
                    {String(sc.attributes.name ?? sc.entityId)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        <section aria-label={copy.room.lamps} className="flex min-h-0 flex-col gap-5">
          <div className="flex flex-col rounded-[28px] border border-line bg-surface px-[22px] py-2.5">
            <h2 className="mb-1.5 mt-3.5 text-[13px] font-semibold uppercase tracking-[1.4px] text-ink-3">{copy.room.lamps}</h2>
            {s.lamps.map((l) => (
              <div key={l.entityId} className="flex h-[68px] items-center gap-3.5 border-t border-[#221F1A]">
                <span className="size-3 shrink-0 rounded-full"
                  style={l.on
                    ? { background: `rgb(${rgb})`, boxShadow: `0 0 14px rgba(${rgb},0.8)` }
                    : { background: l.available ? '#3A352D' : '#5A2E28' }} />
                <span className="flex grow flex-col gap-0.5">
                  <span className="text-base font-semibold">{l.name}</span>
                  <span className={`text-[13px] ${l.available ? 'text-ink-3' : 'text-[#E3A594]'}`}>
                    {!l.exists ? copy.common.notFound
                      : !l.available ? copy.common.offline
                      : l.on ? (l.brightnessPct !== null ? copy.time.percent(l.brightnessPct) : copy.common.on)
                      : copy.common.off}
                  </span>
                </span>
                {l.available && (
                  <Toggle checked={l.on} label={l.name} disabled={!enabled} onChange={(next) => fire(lampCalls([l], next))} />
                )}
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

function BackLink() {
  return (
    <Link to="/" aria-label={copy.common.back}
      className="flex size-14 items-center justify-center rounded-[18px] border border-line-2 bg-surface-2 text-bronze">
      <Icon name="arrowLeft" strokeWidth={2} />
    </Link>
  );
}
