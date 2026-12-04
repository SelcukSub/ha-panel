import type { EntityMap, ServiceCall } from '../data/source';
import type { MediaConfig, PlugConfig, VacuumConfig } from '../config/schema';
import { isAvailable, readNumber } from './entities';
import { copy, intlLocale } from '../i18n';

const oneDecimal = { format: (v: number) => new Intl.NumberFormat(intlLocale(), { maximumFractionDigits: 1 }).format(v) };

export interface VacuumView {
  available: boolean;
  cleaning: boolean;
  state: string;
  statusText: string;
  battery: number | null;
  mode: string | null;
  fan: string | null;
  mopWarn: boolean;
  lastClean: string | null;
  maintenance: { name: string; hours: number } | null;
}

export function vacuumView(cfg: VacuumConfig, entities: EntityMap): VacuumView {
  const v = entities[cfg.entity];
  const available = isAvailable(v);
  const state = available ? v.state : 'unavailable';
  const battery = readNumber(entities, cfg.battery);
  const mode = cfg.mode && isAvailable(entities[cfg.mode]) ? entities[cfg.mode].state : null;
  const fan = available && typeof v.attributes.fan_speed === 'string' ? v.attributes.fan_speed : null;
  const mop = cfg.mopAttached && isAvailable(entities[cfg.mopAttached]) ? entities[cfg.mopAttached].state === 'on' : null;

  let statusText = copy.devices.vacuumStatus[state] ?? state;
  if (state === 'docked' && battery !== null) {
    statusText += ` · ${battery >= 100 ? copy.devices.fullyCharged : copy.devices.charging(battery)}`;
  }

  const endEntity = cfg.lastCleanEnd ? entities[cfg.lastCleanEnd] : undefined;
  const end = isAvailable(endEntity) ? new Date(endEntity.state) : null;
  const minutes = readNumber(entities, cfg.lastCleanMinutes);
  const area = readNumber(entities, cfg.lastCleanArea);
  const lastClean = end && !Number.isNaN(end.getTime())
    ? [
        end.toLocaleDateString(intlLocale(), { day: 'numeric', month: 'long' }),
        minutes !== null ? copy.time.minutes(Math.round(minutes)) : null,
        area !== null ? `${oneDecimal.format(area)} m²` : null,
      ].filter(Boolean).join(' · ')
    : null;

  const due = cfg.maintenance
    .map((m) => ({ name: m.name, hours: readNumber(entities, m.entity) }))
    .filter((m): m is { name: string; hours: number } => m.hours !== null)
    .sort((a, b) => a.hours - b.hours)[0];

  return {
    available,
    cleaning: state === 'cleaning',
    state,
    statusText,
    battery,
    mode,
    fan,
    mopWarn: mop === false && mode !== null && mode !== 'vacuum',
    lastClean,
    maintenance: due ? { name: due.name, hours: Math.round(due.hours) } : null,
  };
}

/** Whole-home clean, or Roborock segment clean for the selected map room ids. */
export function vacuumStartCall(cfg: VacuumConfig, roomIds: number[]): ServiceCall {
  if (roomIds.length === 0) return { domain: 'vacuum', service: 'start', entityId: cfg.entity };
  return {
    domain: 'vacuum',
    service: 'send_command',
    entityId: cfg.entity,
    data: { command: 'app_segment_clean', params: [{ segments: roomIds, repeat: 1 }] },
  };
}

export interface PlugView {
  entityId: string; name: string; available: boolean; on: boolean; watts: number | null; kwh: number | null;
  /** Countdown entity (seconds until the plug switches off), when the plug has one. */
  timer: string | null;
  offAt: string | null;
}

export function plugView(p: PlugConfig, entities: EntityMap, now: Date = new Date()): PlugView {
  const e = entities[p.entity];
  const available = isAvailable(e);
  const on = available && e.state === 'on';
  const timer = p.countdown && isAvailable(entities[p.countdown]) ? p.countdown : null;
  const seconds = timer ? readNumber(entities, timer) : null;
  const end = timer && seconds ? new Date(entities[timer].lastChanged).getTime() + seconds * 1000 : NaN;
  return {
    entityId: p.entity,
    name: p.name,
    available,
    on,
    watts: readNumber(entities, p.power),
    kwh: readNumber(entities, p.energy),
    timer,
    offAt: on && end > now.getTime() ? new Date(end).toISOString() : null,
  };
}

export const plugTimerCall = (countdown: string, seconds: number): ServiceCall =>
  ({ domain: 'number', service: 'set_value', entityId: countdown, data: { value: seconds } });

export interface MediaView {
  entityId: string; name: string; model?: string; available: boolean; on: boolean;
  source: string | null; sources: string[]; volume: number | null;
  /** The DLNA renderer is up, so a stream can be sent to the TV. */
  rendererReady: boolean;
  /** Title of what the renderer plays (a radio station), null when idle. */
  nowPlaying: string | null;
}

export const radioMediaId = (stationId: string) => `media-source://radio_browser/${stationId}`;

/** Samsung key codes for remote.send_command. */
export const TV_KEYS = {
  up: 'KEY_UP', down: 'KEY_DOWN', left: 'KEY_LEFT', right: 'KEY_RIGHT', ok: 'KEY_ENTER',
  back: 'KEY_RETURN', home: 'KEY_HOME', chUp: 'KEY_CHUP', chDown: 'KEY_CHDOWN', mute: 'KEY_MUTE',
} as const;
export type TvKey = keyof typeof TV_KEYS;
export const tvKeyCall = (remote: string, key: TvKey): ServiceCall =>
  ({ domain: 'remote', service: 'send_command', entityId: remote, data: { command: TV_KEYS[key] } });

export function mediaView(m: MediaConfig, entities: EntityMap): MediaView {
  const e = entities[m.entity];
  const available = isAvailable(e);
  const a = e?.attributes ?? {};
  return {
    entityId: m.entity,
    name: m.name,
    model: m.model,
    available,
    on: available && e.state !== 'off' && e.state !== 'standby',
    source: typeof a.source === 'string' ? a.source : null,
    sources: Array.isArray(a.source_list) ? a.source_list.filter((s): s is string => typeof s === 'string') : [],
    volume: typeof a.volume_level === 'number' ? Math.round(a.volume_level * 100) : null,
    ...rendererView(m, entities),
  };
}

function rendererView(m: MediaConfig, entities: EntityMap): Pick<MediaView, 'rendererReady' | 'nowPlaying'> {
  const r = m.renderer ? entities[m.renderer] : undefined;
  const rendererReady = isAvailable(r);
  const title = r?.attributes.media_title;
  return { rendererReady, nowPlaying: rendererReady && r.state === 'playing' && typeof title === 'string' && title ? title.trim() : null };
}
