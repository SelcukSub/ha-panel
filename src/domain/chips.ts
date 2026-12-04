import type { EntityMap } from '../data/source';
import type { PanelConfig } from '../config/schema';
import { readNumber } from './entities';
import { presence } from './security';
import { valveState } from './climate';
import { mediaView, vacuumView } from './devices';
import { systemIssues } from './system';
import { nextSunEvent } from './sun';
import { formatClock } from './format';
import { copy } from '../i18n';

export interface StatusChip { id: string; label: string; to?: string; tone: 'neutral' | 'active' | 'caution' }

const BUSY_VACUUM = ['cleaning', 'returning', 'paused', 'error'];

/** The at-a-glance row under the Home header: only states worth noticing right now. */
export function statusChips(config: PanelConfig, entities: EntityMap, now: Date): StatusChip[] {
  const chips: StatusChip[] = presence(config.persons, entities).map((p) => ({
    id: p.entityId,
    label: copy.chips.person(p.name.split(' ')[0], p.home),
    to: '/security',
    tone: p.home ? 'active' : 'neutral',
  }));

  const heatingRooms = config.rooms.filter((r) => {
    const temp = readNumber(entities, r.temperature);
    return r.climate.some((id) => valveState(entities, id, temp, '').heating);
  }).length;
  if (heatingRooms > 0) chips.push({ id: 'heating', label: copy.chips.heating(heatingRooms), to: '/climate', tone: 'active' });

  if (config.vacuum) {
    const v = vacuumView(config.vacuum, entities);
    if (BUSY_VACUUM.includes(v.state)) {
      chips.push({ id: 'vacuum', label: copy.chips.vacuum(v.statusText), to: '/devices', tone: v.state === 'error' ? 'caution' : 'active' });
    }
  }

  config.media
    .map((m) => mediaView(m, entities))
    .filter((m) => m.on)
    .forEach((m) => chips.push({ id: m.entityId, label: m.nowPlaying ? copy.chips.mediaPlaying(m.name, m.nowPlaying) : copy.chips.mediaOn(m.name), to: '/devices', tone: 'active' }));

  const issues = systemIssues(config, entities, now);
  if (issues > 0) chips.push({ id: 'system', label: copy.chips.system(issues), to: '/system', tone: 'caution' });

  const sun = nextSunEvent(entities);
  if (sun) chips.push({ id: 'sun', label: copy.chips.sun(sun.kind, formatClock(new Date(sun.at))), tone: 'neutral' });
  return chips;
}
