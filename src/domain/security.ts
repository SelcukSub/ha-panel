import type { EntityMap, LogEntry } from '../data/source';
import type { Opening } from '../config/schema';
import { isAvailable } from './entities';
import { formatClock } from './format';
import { copy, intlLocale } from '../i18n';

export interface OpeningState { entityId: string; name: string; kind: 'door' | 'window'; state: 'open' | 'closed' | 'unknown'; since: string }

export function openingStates(openings: Opening[], entities: EntityMap): OpeningState[] {
  return openings.map((o) => {
    const e = entities[o.entity];
    const state = !isAvailable(e) ? 'unknown' : e.state === 'on' ? 'open' : 'closed';
    return { entityId: o.entity, name: o.name, kind: o.kind, state, since: e?.lastChanged ?? '' };
  });
}

export interface Presence { entityId: string; name: string; home: boolean; since: string; picture: string | null }

export function presence(persons: string[], entities: EntityMap): Presence[] {
  return persons
    .filter((id) => isAvailable(entities[id]))
    .map((id) => {
      const e = entities[id];
      const name = typeof e.attributes.friendly_name === 'string' ? e.attributes.friendly_name : id.split('.')[1];
      const picture = typeof e.attributes.entity_picture === 'string' ? e.attributes.entity_picture : null;
      return { entityId: id, name, home: e.state === 'home', since: e.lastChanged, picture };
    });
}

/** "2 saattir evde" — how long the person has been in their current state. */
export function presenceFor(p: Presence, now: Date): string {
  const minutes = Math.max(0, Math.floor((now.getTime() - new Date(p.since).getTime()) / 60_000));
  if (!Number.isFinite(minutes) || minutes < 5) return p.home ? copy.security.justArrived : copy.security.justLeft;
  const where = p.home ? copy.security.atHome : copy.security.outside;
  if (minutes < 60) return copy.security.forMinutes(minutes, where);
  if (minutes < 24 * 60) return copy.security.forHours(Math.floor(minutes / 60), where);
  return copy.security.forDays(Math.floor(minutes / 1440), where);
}

export interface Battery { entityId: string; name: string; level: number }

function batteryName(entityId: string, friendly: unknown): string {
  const raw = typeof friendly === 'string' ? friendly : entityId.split('.')[1].replace(/_/g, ' ');
  const cleaned = raw.replace(/[\s_-]*(battery|battery level|pil)$/i, '').trim();
  return cleaned.charAt(0).toLocaleUpperCase(intlLocale()) + cleaned.slice(1);
}

export function batteries(entities: EntityMap, labels: Record<string, string> = {}): Battery[] {
  return Object.values(entities)
    .filter((e) => e.entityId.startsWith('sensor.') && e.attributes.device_class === 'battery' && isAvailable(e))
    .map((e) => ({ entityId: e.entityId, name: labels[e.entityId] ?? batteryName(e.entityId, e.attributes.friendly_name), level: Number(e.state) }))
    .filter((b) => Number.isFinite(b.level))
    .sort((a, b) => a.level - b.level);
}

/** Keeps the batteries that need attention visible and folds the healthy ones into one summary row. */
export function collapseBatteries(list: Battery[], healthyFrom: number, maxShown = 4) {
  const shown = list.filter((b) => b.level < healthyFrom).slice(0, maxShown);
  const rest = list.filter((b) => !shown.includes(b));
  return {
    shown,
    rest: rest.length ? { count: rest.length, min: Math.min(...rest.map((b) => b.level)), max: Math.max(...rest.map((b) => b.level)) } : null,
  };
}

export interface TimelineItem { when: string; title: string; detail: string; tone: 'door' | 'window' | 'person' }

export function timeline(log: LogEntry[], openings: Opening[], people: Presence[]): TimelineItem[] {
  const items: TimelineItem[] = [];
  const sorted = [...log].sort((a, b) => a.when.localeCompare(b.when));
  for (const o of openings) {
    const entries = sorted.filter((e) => e.entityId === o.entity);
    entries.forEach((e, i) => {
      if (e.state !== 'on') return;
      const close = entries.slice(i + 1).find((x) => x.state === 'off');
      const minutes = close ? Math.round((Date.parse(close.when) - Date.parse(e.when)) / 60000) : null;
      items.push({
        when: e.when,
        title: copy.security.opened(o.name),
        detail: minutes === null ? copy.security.stillOpen : copy.security.closedAfter(minutes),
        tone: o.kind,
      });
    });
  }
  for (const p of people) {
    let last: string | undefined;
    for (const e of sorted.filter((x) => x.entityId === p.entityId)) {
      const home = e.state === 'home';
      const key = home ? 'home' : 'away';
      if (key === last) continue;
      last = key;
      items.push({ when: e.when, title: home ? copy.security.arrived(p.name) : copy.security.left(p.name), detail: '', tone: 'person' });
    }
  }
  return items.sort((a, b) => b.when.localeCompare(a.when));
}

export function lastOpened(log: LogEntry[], entityId: string): string | null {
  const opens = log.filter((e) => e.entityId === entityId && e.state === 'on').map((e) => e.when).sort();
  return opens.length ? opens[opens.length - 1] : null;
}

export function sinceText(iso: string, now: Date): string {
  const t = new Date(iso);
  const hours = (now.getTime() - t.getTime()) / 3_600_000;
  if (!Number.isFinite(hours) || hours >= 24) return copy.security.sinceLong;
  if (t.toDateString() === now.toDateString()) return copy.security.sinceToday(formatClock(t));
  return copy.security.sinceYesterday(formatClock(t));
}
