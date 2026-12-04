import { useState } from 'react';
import { useConfig } from '../../app/bootstrap';
import { Header } from '../../app/Header';
import { useControlsEnabled } from '../../app/ConnectionBanner';
import { useHome } from '../../data/store';
import { useNow } from '../../app/useNow';
import { formatClock } from '../../domain/format';
import type { ServiceCall } from '../../data/source';
import type { MediaConfig, VacuumConfig } from '../../config/schema';
import { vacuumView, vacuumStartCall, plugView, mediaView, plugTimerCall } from '../../domain/devices';
import { Segmented } from '../../ui/Segmented';
import { Stepper } from '../../ui/Stepper';
import { Toggle } from '../../ui/Toggle';
import { Icon } from '../../ui/Icon';
import { copy, intlLocale } from '../../i18n';
import { TvSheet, type TvTab } from './TvSheet';
import { inShell } from '../../ui/inShell';

const kwhFormat = { format: (v: number) => new Intl.NumberFormat(intlLocale(), { maximumFractionDigits: 2 }).format(v) };
const sectionTitle = 'text-[13px] font-semibold uppercase tracking-[1.2px] text-ink-3';

function useSend() {
  const call = useHome((s) => s.call);
  return (c: ServiceCall) => void call(c).catch(() => {});
}

function MapSheet({ title, src, onClose }: { title: string; src: string; onClose: () => void }) {
  return inShell(
    <div className="absolute inset-0 z-[58] flex items-center justify-center bg-black/70" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title}
        className="flex max-h-[calc(100%-48px)] flex-col gap-3 rounded-[28px] border border-line-3 bg-surface-2 p-5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="m-0 text-xl font-bold">{title}</h2>
          <button type="button" aria-label={copy.quick.close} onClick={onClose}
            className="flex size-11 items-center justify-center rounded-xl border border-line-3 text-ink-2"><Icon name="close" size={20} strokeWidth={2} /></button>
        </div>
        <img src={src} alt={title} className="min-h-0 max-w-[1100px] rounded-2xl object-contain" />
      </div>
    </div>
  );
}

function VacuumCard({ cfg }: { cfg: VacuumConfig }) {
  const entities = useHome((s) => s.entities);
  const [mapOpen, setMapOpen] = useState(false);
  const mapPicture = cfg.map ? entities[cfg.map]?.attributes.entity_picture : undefined;
  const mapUrl = typeof mapPicture === 'string' ? mapPicture : null;
  const enabled = useControlsEnabled();
  const send = useSend();
  const [selected, setSelected] = useState<number[]>([]);
  const v = vacuumView(cfg, entities);
  const usable = enabled && v.available;
  const modes = (['vacuum', 'vac_and_mop', 'mop'] as const).map((m) => ({ value: m, label: copy.devices.modes[m] }));
  const fans = (['quiet', 'balanced', 'turbo'] as const).map((f) => ({ value: f, label: copy.devices.fans[f] }));
  const toggleRoom = (id: number) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <section aria-label={cfg.name}
      className={`flex min-h-0 flex-col gap-[18px] rounded-[28px] border px-[26px] py-6 transition-colors ${v.cleaning ? 'border-lit-line' : 'border-line bg-surface'}`}
      style={v.cleaning ? { background: 'radial-gradient(520px 260px at 20% 0%, rgba(240,211,166,0.16), transparent 70%), #1B1813' } : undefined}>
      <div className="flex items-center gap-[18px]">
        <span className="flex size-[72px] shrink-0 items-center justify-center rounded-full border border-line-3 bg-[#221F1A]">
          <Icon name="vacuum" size={30} className={v.state === 'error' ? 'text-alert' : v.cleaning ? 'text-accent' : 'text-ok'} />
        </span>
        <div className="flex grow flex-col gap-1">
          <h2 className="m-0 text-2xl font-bold">{cfg.name}</h2>
          <span className={`text-[15px] font-semibold ${
            !v.available || v.state === 'error' ? 'text-alert' : v.state === 'paused' ? 'text-caution' : v.cleaning ? 'text-accent' : 'text-ok'}`}>{v.statusText}</span>
        </div>
        {v.battery !== null && (
          <div className="flex flex-col items-end">
            <span className="font-display text-[40px] leading-none">{copy.time.percent(v.battery)}</span>
            <span className="text-xs text-ink-3">{copy.devices.battery}</span>
          </div>
        )}
      </div>

      {cfg.rooms.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className={sectionTitle}>{copy.devices.rooms}</span>
          <div className="flex flex-wrap gap-2">
            {cfg.rooms.map((r) => {
              const on = selected.includes(r.id);
              return (
                <button key={r.id} type="button" aria-pressed={on} disabled={!usable || v.cleaning} onClick={() => toggleRoom(r.id)}
                  className={`h-12 rounded-[14px] border px-4 text-[15px] font-bold disabled:opacity-40 ${
                    on ? 'border-[#B08B5C] bg-[#2A241B] text-accent' : 'border-line-3 text-ink-2'}`}>
                  {r.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3.5">
        <div className="grid grid-cols-[96px_minmax(0,1fr)] items-center gap-3">
          <span className={sectionTitle}>{copy.devices.mode}</span>
          <Segmented label={copy.devices.mode} value={modes.some((m) => m.value === v.mode) ? (v.mode as (typeof modes)[number]['value']) : null}
            options={modes} accentValue={v.mode as (typeof modes)[number]['value']} disabled={!usable || !cfg.mode}
            onChange={(option) => cfg.mode && send({ domain: 'select', service: 'select_option', entityId: cfg.mode, data: { option } })} />
        </div>
        <div className="grid grid-cols-[96px_minmax(0,1fr)] items-center gap-3">
          <span className={sectionTitle}>{copy.devices.fan}</span>
          <Segmented label={copy.devices.fan} value={fans.some((f) => f.value === v.fan) ? (v.fan as (typeof fans)[number]['value']) : null}
            options={fans} accentValue={v.fan as (typeof fans)[number]['value']} disabled={!usable}
            onChange={(fan_speed) => send({ domain: 'vacuum', service: 'set_fan_speed', entityId: cfg.entity, data: { fan_speed } })} />
        </div>
      </div>

      {v.mopWarn && (
        <div className="flex items-center gap-2.5 rounded-[14px] border border-caution-line bg-caution-bg px-3.5 py-3 text-sm font-semibold text-[#F6D7AE]">
          <Icon name="alert" size={18} className="text-caution" />{copy.devices.mopWarn}
        </div>
      )}

      <div className="flex gap-2.5">
        <button type="button" disabled={!usable}
          onClick={() => {
            if (v.cleaning) return send({ domain: 'vacuum', service: 'stop', entityId: cfg.entity });
            send(vacuumStartCall(cfg, selected));
            // The chosen rooms are spent once a clean starts; the next one begins from a clean slate.
            setSelected([]);
          }}
          className={`h-[60px] grow rounded-[18px] text-[17px] font-extrabold disabled:opacity-40 ${v.cleaning ? 'bg-line-3 text-ink' : 'bg-accent text-accent-ink'}`}>
          {v.cleaning ? copy.devices.stop : selected.length ? copy.devices.startRooms(selected.length) : copy.devices.startAll}
        </button>
        <button type="button" disabled={!usable} onClick={() => send({ domain: 'vacuum', service: 'return_to_base', entityId: cfg.entity })}
          className="h-[60px] rounded-[18px] border border-line-3 bg-surface-3 px-[18px] text-[15px] font-bold disabled:opacity-40">
          {copy.devices.dock}
        </button>
        <button type="button" aria-label={copy.devices.locate} disabled={!usable} onClick={() => send({ domain: 'vacuum', service: 'locate', entityId: cfg.entity })}
          className="flex size-[60px] items-center justify-center rounded-[18px] border border-line-3 bg-surface-3 text-bronze disabled:opacity-40">
          <Icon name="speaker" />
        </button>
        {mapUrl && (
          <button type="button" aria-label={copy.devices.map} onClick={() => setMapOpen(true)}
            className="flex size-[60px] items-center justify-center rounded-[18px] border border-line-3 bg-surface-3 text-bronze">
            <Icon name="map" />
          </button>
        )}
      </div>
      {mapOpen && mapUrl && <MapSheet title={copy.devices.mapTitle(cfg.name)} src={mapUrl} onClose={() => setMapOpen(false)} />}

      <div className="mt-auto grid grid-cols-2 gap-2.5">
        <div className="flex flex-col gap-0.5 rounded-[14px] bg-surface-3 px-3.5 py-3">
          <span className="text-xs text-ink-3">{copy.devices.lastClean}</span>
          <span className="text-sm font-bold">{v.lastClean ?? copy.common.dash}</span>
        </div>
        <div className="flex flex-col gap-0.5 rounded-[14px] bg-surface-3 px-3.5 py-3">
          <span className="text-xs text-ink-3">{copy.devices.maintenance}</span>
          <span className={`text-sm font-bold ${v.maintenance && v.maintenance.hours < 48 ? 'text-caution' : ''}`}>
            {v.maintenance ? copy.devices.hoursLeft(v.maintenance.name, v.maintenance.hours) : copy.common.dash}
          </span>
        </div>
      </div>
    </section>
  );
}

function MediaCard({ cfg }: { cfg: MediaConfig }) {
  const entities = useHome((s) => s.entities);
  const enabled = useControlsEnabled();
  const send = useSend();
  const raw = useHome((s) => s.raw);
  const m = mediaView(cfg, entities);
  // Source/volume only work once the TV has really woken up, not on the optimistic "on".
  const live = enabled && m.available && mediaView(cfg, raw).on;
  const config = useConfig();
  const [sheet, setSheet] = useState<TvTab | null>(null);
  const hasRadio = !!cfg.renderer && config.radios.length > 0;

  return (
    <section aria-label={m.name} className="flex flex-col gap-4 rounded-[28px] border border-line bg-surface px-6 py-[22px]">
      <div className="flex items-center gap-3.5">
        <div className="flex grow flex-col gap-0.5">
          <h2 className="m-0 text-xl font-bold">{m.name}</h2>
          <span className="text-[13px] text-ink-3">
            {[m.model, !m.available ? copy.common.offline : m.on ? copy.devices.tvOn(m.nowPlaying ?? m.source) : copy.devices.tvOff].filter(Boolean).join(' · ')}
          </span>
        </div>
        {cfg.remote && (
          <button type="button" onClick={() => setSheet('remote')}
            className="h-11 rounded-[14px] border border-line-3 bg-surface-3 px-4 text-sm font-bold">{copy.devices.remote}</button>
        )}
        {hasRadio && (
          <button type="button" onClick={() => setSheet('radio')}
            className={`h-11 rounded-[14px] px-4 text-sm font-bold ${m.nowPlaying ? 'bg-accent text-accent-ink' : 'border border-line-3 bg-surface-3'}`}>{copy.devices.radio}</button>
        )}
        <button type="button" aria-label={copy.devices.power(m.name)} disabled={!enabled || !m.available}
          onClick={() => send({ domain: 'media_player', service: m.on ? 'turn_off' : 'turn_on', entityId: m.entityId })}
          className={`flex size-[60px] items-center justify-center rounded-full disabled:opacity-40 ${
            m.on ? 'bg-accent text-accent-ink' : 'border border-line-3 bg-[#221F1A] text-[#B8AE9C]'}`}>
          <Icon name="power" size={24} strokeWidth={2} />
        </button>
      </div>
      <div className="flex items-center gap-2.5">
        {m.sources.length > 0 && (
          <div className="grow">
            <Segmented label={copy.devices.source} value={m.source} options={m.sources.map((s) => ({ value: s, label: s }))} disabled={!live}
              onChange={(source) => send({ domain: 'media_player', service: 'select_source', entityId: m.entityId, data: { source } })} />
          </div>
        )}
        <Stepper value={m.volume !== null ? m.volume : copy.common.dash} caption={copy.devices.volume} disabled={!live}
          downLabel={copy.devices.volDown} upLabel={copy.devices.volUp}
          onDown={() => send({ domain: 'media_player', service: 'volume_down', entityId: m.entityId })}
          onUp={() => send({ domain: 'media_player', service: 'volume_up', entityId: m.entityId })} />
      </div>
      {sheet && <TvSheet cfg={cfg} initialTab={sheet} onClose={() => setSheet(null)} />}
    </section>
  );
}

export function DevicesPage() {
  const config = useConfig();
  const entities = useHome((s) => s.entities);
  const enabled = useControlsEnabled();
  const send = useSend();
  const now = useNow();
  const [timerOpen, setTimerOpen] = useState<string | null>(null);
  const plugs = config.plugs.map((p) => plugView(p, entities, now));
  const watts = plugs.filter((p) => p.on && p.watts !== null).reduce((sum, p) => sum + (p.watts ?? 0), 0);
  const anyPower = plugs.some((p) => p.watts !== null);
  const kwhTotal = plugs.reduce((sum, p) => sum + (p.kwh ?? 0), 0);

  return (
    <>
      <Header title={copy.devices.title} subtitle={copy.devices.subtitle(anyPower ? `${Math.round(watts)} W` : `${copy.common.dash} W`)} />
      <main className="grid min-h-0 grow grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-[18px] px-9 pb-7 pt-[18px]">
        {config.vacuum ? <VacuumCard cfg={config.vacuum} /> : <div />}
        <div className="flex min-h-0 flex-col gap-[18px]">
          {config.media.map((m) => <MediaCard key={m.entity} cfg={m} />)}
          {plugs.length > 0 && (
            <section aria-label={copy.devices.plugs} className="flex min-h-0 grow flex-col rounded-[28px] border border-line bg-surface px-6 py-2">
              <div className="mb-1.5 mt-3.5 flex items-baseline justify-between">
                <h2 className={`m-0 ${sectionTitle}`}>{copy.devices.plugs}</h2>
                <span className="text-[13px] text-ink-3">{copy.devices.meterTotal(kwhFormat.format(kwhTotal))}</span>
              </div>
              {plugs.map((p) => (
                <div key={p.entityId} className="flex h-[66px] items-center gap-3.5 border-t border-[#221F1A]">
                  {timerOpen === p.entityId && p.timer ? (
                    <span className="flex grow items-center gap-2">
                      {copy.devices.timerOptions.map(([seconds, label]) => (
                        <button key={seconds} type="button" disabled={!enabled}
                          onClick={() => { send(plugTimerCall(p.timer!, seconds)); setTimerOpen(null); }}
                          className="h-11 rounded-xl border border-line-3 px-3 text-sm font-bold disabled:opacity-40">{label}</button>
                      ))}
                      {p.offAt && (
                        <button type="button" disabled={!enabled}
                          onClick={() => { send(plugTimerCall(p.timer!, 0)); setTimerOpen(null); }}
                          className="h-11 rounded-xl px-3 text-sm font-bold text-ink-3 disabled:opacity-40">{copy.devices.timerCancel}</button>
                      )}
                    </span>
                  ) : (
                    <span className="flex min-w-0 grow flex-col gap-0.5">
                      <span className="text-base font-semibold">{p.name}</span>
                      <span className={`truncate text-[13px] ${p.offAt ? 'text-accent' : 'text-ink-3'}`}>
                        {!p.available ? copy.common.offline
                          : p.offAt ? copy.devices.offAt(formatClock(new Date(p.offAt)))
                          : copy.devices.plugMeta(p.on, kwhFormat.format(p.kwh ?? 0))}
                      </span>
                    </span>
                  )}
                  {p.on && p.timer && (
                    <button type="button" aria-label={copy.devices.timer(p.name)} aria-expanded={timerOpen === p.entityId}
                      onClick={() => setTimerOpen(timerOpen === p.entityId ? null : p.entityId)}
                      className={`flex size-11 shrink-0 items-center justify-center rounded-xl border ${p.offAt || timerOpen === p.entityId ? 'border-[#8A6C45] text-accent' : 'border-line-3 text-ink-3'}`}>
                      <Icon name="timer" size={20} />
                    </button>
                  )}
                  <span className={`text-[15px] font-bold tabular-nums ${p.on && (p.watts ?? 0) > 0 ? 'text-accent' : 'text-ink-3'}`}>
                    {p.on && p.watts !== null ? `${Math.round(p.watts)} W` : copy.common.dash}
                  </span>
                  {p.available && (
                    <Toggle checked={p.on} label={copy.devices.plugLabel(p.name)} disabled={!enabled}
                      onChange={(next) => send({ domain: 'switch', service: next ? 'turn_on' : 'turn_off', entityId: p.entityId })} />
                  )}
                </div>
              ))}
            </section>
          )}
        </div>
      </main>
    </>
  );
}
