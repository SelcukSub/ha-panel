import { useState, type ReactNode } from 'react';
import { useConfig } from '../../app/bootstrap';
import { useControlsEnabled } from '../../app/ConnectionBanner';
import { useHome } from '../../data/store';
import type { MediaConfig, RadioConfig } from '../../config/schema';
import { mediaView, radioMediaId, tvKeyCall, type TvKey } from '../../domain/devices';
import { isAvailable } from '../../domain/entities';
import { Segmented } from '../../ui/Segmented';
import { Icon } from '../../ui/Icon';
import { useToasts } from '../../ui/toasts';
import { copy, intlLocale } from '../../i18n';
import { inShell } from '../../ui/inShell';

export type TvTab = 'remote' | 'radio';
// A cold TV needs ~10–20 s before its DLNA renderer answers.
const RENDERER_WAIT_MS = 30_000;

/** Resolves true once the renderer is reachable, false after the timeout. */
function waitForRenderer(renderer: string, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const ready = () => isAvailable(useHome.getState().raw[renderer]);
    if (ready()) return resolve(true);
    const timer = setTimeout(() => { unsub(); resolve(false); }, timeoutMs);
    const unsub = useHome.subscribe(() => {
      if (!ready()) return;
      clearTimeout(timer);
      unsub();
      resolve(true);
    });
  });
}

const norm = (s: string) => s.toLocaleLowerCase(intlLocale()).replace(/[^a-z0-9çğıöşü]/g, '');
/** The renderer reports the stream's own title, which may be longer or shorter than our label. */
const sameStation = (title: string, name: string) => {
  const a = norm(title), b = norm(name);
  return !!a && !!b && (a.includes(b) || b.includes(a));
};

function Key({ label, onPress, disabled, children, className = '' }: { label: string; onPress: () => void; disabled: boolean; children: ReactNode; className?: string }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onPress}
      className={`flex items-center justify-center rounded-2xl border border-line-3 bg-surface-3 text-ink disabled:opacity-40 ${className}`}>
      {children}
    </button>
  );
}

function RemotePad({ remote, disabled }: { remote: string; disabled: boolean }) {
  const call = useHome((s) => s.call);
  const press = (key: TvKey) => () => void call(tvKeyCall(remote, key)).catch(() => {});
  const k = copy.devices.keys;
  const arrow = (key: TvKey, label: string, icon: 'chevronUp' | 'chevronDown' | 'chevronLeft' | 'chevronRight') => (
    <Key label={label} onPress={press(key)} disabled={disabled} className="size-full">
      <Icon name={icon} size={28} strokeWidth={2.2} />
    </Key>
  );

  return (
    <div className="flex items-center justify-center gap-10">
      <div className="grid size-[252px] grid-cols-3 grid-rows-3 gap-2">
        <span />{arrow('up', k.up, 'chevronUp')}<span />
        {arrow('left', k.left, 'chevronLeft')}
        <Key label={k.ok} onPress={press('ok')} disabled={disabled} className="size-full bg-line-3 text-base font-bold">{k.okShort}</Key>
        {arrow('right', k.right, 'chevronRight')}
        <span />{arrow('down', k.down, 'chevronDown')}<span />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Key label={k.back} onPress={press('back')} disabled={disabled} className="h-14 w-[120px] text-[15px] font-bold">{k.back}</Key>
        <Key label={k.home} onPress={press('home')} disabled={disabled} className="h-14 w-[120px] text-[15px] font-bold">{k.home}</Key>
        <Key label={k.chUp} onPress={press('chUp')} disabled={disabled} className="h-14 w-[120px] text-[15px] font-bold">{k.chUpShort}</Key>
        <Key label={k.chDown} onPress={press('chDown')} disabled={disabled} className="h-14 w-[120px] text-[15px] font-bold">{k.chDownShort}</Key>
        <Key label={k.mute} onPress={press('mute')} disabled={disabled} className="col-span-2 h-14 text-[15px] font-bold">{k.mute}</Key>
      </div>
    </div>
  );
}

function RadioGrid({ cfg, stations }: { cfg: MediaConfig; stations: RadioConfig[] }) {
  const entities = useHome((s) => s.entities);
  const call = useHome((s) => s.call);
  const enabled = useControlsEnabled();
  const [starting, setStarting] = useState<string | null>(null);
  const m = mediaView(cfg, entities);
  const renderer = cfg.renderer!;

  const play = async (st: RadioConfig) => {
    setStarting(st.id);
    try {
      if (!m.on) await call({ domain: 'media_player', service: 'turn_on', entityId: cfg.entity });
      if (!(await waitForRenderer(renderer, RENDERER_WAIT_MS))) {
        useToasts.getState().push({ message: copy.devices.radioTvNotReady, tone: 'error' });
        return;
      }
      await call({ domain: 'media_player', service: 'play_media', entityId: renderer,
        data: { media_content_id: radioMediaId(st.id), media_content_type: 'music' } });
    } catch {
      // The store already shows the failure toast.
    } finally {
      setStarting(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex min-h-11 items-center justify-between gap-4">
        <span data-testid="radio-status" className="text-[15px] text-ink-2">
          {starting ? (m.on ? copy.devices.radioStarting : copy.devices.radioWakingTv)
            : m.nowPlaying ? copy.devices.radioPlaying(m.nowPlaying)
            : m.on ? copy.devices.radioPick : copy.devices.radioTvOff}
        </span>
        {m.nowPlaying && (
          <button type="button" disabled={!enabled}
            onClick={() => void call({ domain: 'media_player', service: 'media_stop', entityId: renderer }).catch(() => {})}
            className="h-11 rounded-[14px] border border-line-3 bg-surface-3 px-[18px] text-sm font-bold disabled:opacity-40">
            {copy.devices.radioStop}
          </button>
        )}
      </div>
      <ul className="m-0 grid list-none grid-cols-5 gap-2.5 p-0">
        {stations.map((st) => {
          const active = !!m.nowPlaying && sameStation(m.nowPlaying, st.name);
          return (
            <li key={st.id}>
              <button type="button" disabled={!enabled || starting !== null} aria-pressed={active}
                onClick={() => void play(st)}
                className={`flex h-16 w-full items-center justify-center rounded-2xl px-2 text-center text-[15px] font-bold leading-tight disabled:opacity-40 ${
                  active ? 'bg-accent text-accent-ink' : starting === st.id ? 'border-[1.5px] border-[#B08B5C] bg-[#221C15]' : 'border border-line-3 bg-surface-3'}`}>
                {st.name}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** TV remote and radio, opened from the TV card. */
export function TvSheet({ cfg, initialTab, onClose }: { cfg: MediaConfig; initialTab: TvTab; onClose: () => void }) {
  const config = useConfig();
  const entities = useHome((s) => s.entities);
  const enabled = useControlsEnabled();
  const hasRadio = !!cfg.renderer && config.radios.length > 0;
  const [tab, setTab] = useState<TvTab>(cfg.remote ? initialTab : 'radio');
  const m = mediaView(cfg, entities);
  const tabs = [
    ...(cfg.remote ? [{ value: 'remote' as const, label: copy.devices.remote }] : []),
    ...(hasRadio ? [{ value: 'radio' as const, label: copy.devices.radio }] : []),
  ];

  return inShell(
    <div className="absolute inset-0 z-[58] flex items-center justify-center bg-black/55" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={m.name} onClick={(e) => e.stopPropagation()}
        className="flex w-[820px] flex-col gap-5 rounded-[28px] border border-line-3 bg-surface-2 p-6 shadow-[0_20px_60px_rgba(0,0,0,0.6)]">
        <div className="flex items-center gap-4">
          <div className="flex grow flex-col">
            <h2 className="m-0 text-2xl font-bold">{m.name}</h2>
            <span className="text-sm text-ink-3">{!m.available ? copy.common.offline : m.on ? copy.devices.tvOn(m.nowPlaying ?? m.source) : copy.devices.tvOff}</span>
          </div>
          {tabs.length > 1 && (
            <div className="w-[240px]"><Segmented label={m.name} value={tab} options={tabs} onChange={setTab} /></div>
          )}
          <button type="button" aria-label={copy.quick.close} onClick={onClose}
            className="flex size-11 items-center justify-center rounded-xl border border-line-3 text-ink-2"><Icon name="close" size={20} strokeWidth={2} /></button>
        </div>
        {tab === 'remote' && cfg.remote && (
          <>
            {!m.on && <p className="m-0 text-[15px] text-ink-3">{copy.devices.remoteTvOff}</p>}
            <RemotePad remote={cfg.remote} disabled={!enabled || !m.on || !isAvailable(entities[cfg.remote])} />
          </>
        )}
        {tab === 'radio' && hasRadio && <RadioGrid cfg={cfg} stations={config.radios} />}
      </div>
    </div>
  );
}
