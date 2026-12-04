import { intlLocale } from '../i18n';
import type { EntityMap } from '../data/source';
import type { NotificationKind, PanelConfig } from '../config/schema';
import { isAvailable } from './entities';
import { batteries } from './security';

export const LOW_BATTERY = 30;

const friendly = (entities: EntityMap, id: string) => {
  const n = entities[id]?.attributes.friendly_name;
  return typeof n === 'string' ? n : id.split('.')[1];
};

export interface PendingUpdate { entityId: string; name: string; installed: string | null; latest: string | null }

export function pendingUpdates(entities: EntityMap): PendingUpdate[] {
  return Object.values(entities)
    .filter((e) => e.entityId.startsWith('update.') && e.state === 'on')
    .map((e) => ({
      entityId: e.entityId,
      name: friendly(entities, e.entityId).replace(/\s+update$/i, ''),
      installed: typeof e.attributes.installed_version === 'string' ? e.attributes.installed_version : null,
      latest: typeof e.attributes.latest_version === 'string' ? e.attributes.latest_version : null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, intlLocale()));
}

export interface OfflineDevice { entityId: string; name: string; room: string | null; missing: boolean }

/** Every entity the panel is configured to use that HA does not have or reports as unavailable. */
export function offlineDevices(config: PanelConfig, entities: EntityMap): OfflineDevice[] {
  const seen = new Map<string, string | null>();
  const add = (id: string | undefined, room: string | null) => { if (id && !seen.has(id)) seen.set(id, room); };
  for (const r of config.rooms) {
    [...r.lights, ...r.climate, ...r.devices, r.window, r.lightGroup].forEach((id) => add(id, r.name));
    for (const ref of [r.temperature, r.humidity]) add(typeof ref === 'string' ? ref : ref?.entity, r.name);
  }
  config.openings.forEach((o) => add(o.entity, null));
  config.plugs.forEach((p) => add(p.entity, null));
  config.media.forEach((m) => add(m.entity, null));
  add(config.vacuum?.entity, null);
  return [...seen.entries()]
    .filter(([id]) => !config.hidden.includes(id) && !isAvailable(entities[id]))
    .map(([id, room]) => ({ entityId: id, name: friendly(entities, id), room, missing: !entities[id] }));
}

export interface AutomationItem { entityId: string; name: string; on: boolean; lastTriggered: string | null }

export function automations(entities: EntityMap, exclude: string[] = []): AutomationItem[] {
  return Object.values(entities)
    .filter((e) => e.entityId.startsWith('automation.') && isAvailable(e) && !exclude.includes(e.entityId))
    .map((e) => ({
      entityId: e.entityId,
      name: friendly(entities, e.entityId),
      on: e.state === 'on',
      lastTriggered: typeof e.attributes.last_triggered === 'string' ? e.attributes.last_triggered : null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, intlLocale()));
}

const PRESENCE_KINDS: NotificationKind[] = ['door', 'leftOpen'];

export interface NotificationItem {
  entityId: string; kind: NotificationKind; on: boolean; lastTriggered: string | null; missing: boolean; needsPresence: boolean;
}

/** Phone notification automations in config order; `missing` when HA does not have the automation (yet). */
export function notifications(config: PanelConfig, entities: EntityMap): NotificationItem[] {
  return config.notifications.map(({ entity, kind }) => {
    const e = entities[entity];
    const last = e?.attributes.last_triggered;
    return {
      entityId: entity,
      kind,
      on: e?.state === 'on',
      lastTriggered: typeof last === 'string' ? last : null,
      missing: !isAvailable(e),
      needsPresence: PRESENCE_KINDS.includes(kind),
    };
  });
}

export function lowBatteries(config: PanelConfig, entities: EntityMap) {
  return batteries(entities, config.labels).filter((b) => b.level < LOW_BATTERY && !config.batteryExclude.includes(b.entityId));
}

export function bridgeConnected(config: PanelConfig, entities: EntityMap): boolean | null {
  const id = config.system.zigbeeBridge;
  if (!id || !isAvailable(entities[id])) return id ? false : null;
  return entities[id].state === 'on';
}

const BACKUP_STALE_MS = 48 * 3600_000;

export interface BackupStatus { state: 'ok' | 'stale' | 'none'; last: string | null }

/** Last successful automatic backup; null when the panel is not told which sensor to watch. */
export function backupStatus(config: PanelConfig, entities: EntityMap, now: Date): BackupStatus | null {
  const id = config.system.backup;
  if (!id) return null;
  const e = entities[id];
  const t = isAvailable(e) ? Date.parse(e.state) : NaN;
  if (!Number.isFinite(t)) return { state: 'none', last: null };
  return { state: now.getTime() - t > BACKUP_STALE_MS ? 'stale' : 'ok', last: new Date(t).toISOString() };
}

export function systemIssues(config: PanelConfig, entities: EntityMap, now: Date = new Date()): number {
  const backup = backupStatus(config, entities, now);
  return (backup && backup.state !== 'ok' ? 1 : 0)
    + pendingUpdates(entities).length
    + offlineDevices(config, entities).length
    + lowBatteries(config, entities).length
    + (bridgeConnected(config, entities) === false ? 1 : 0);
}
