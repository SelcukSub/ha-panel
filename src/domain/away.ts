import type { EntityMap, ServiceCall } from '../data/source';
import type { PanelConfig } from '../config/schema';
import { roomSummary } from './rooms';
import { lampCalls } from './actions';
import { isAvailable } from './entities';
import { mediaView } from './devices';
import { copy } from '../i18n';

export interface AwayPlan { calls: ServiceCall[]; restore: ServiceCall[]; summary: string[] }

/** What "I'm leaving" will do right now, plus how to undo the reversible part (the lights). */
export function buildAway(config: PanelConfig, entities: EntityMap): AwayPlan {
  const calls: ServiceCall[] = [];
  const restore: ServiceCall[] = [];
  const summary: string[] = [];

  if (config.away.lights) {
    const on = config.rooms.flatMap((r) => roomSummary(r, entities, config.hidden, config.labels).lamps).filter((l) => l.on);
    if (on.length) {
      calls.push(...lampCalls(on, false));
      restore.push(...lampCalls(on, true));
      summary.push(copy.away.lights(on.length));
    }
  }
  if (config.away.media) {
    const on = config.media.map((m) => mediaView(m, entities)).filter((m) => m.on);
    if (on.length) {
      calls.push({ domain: 'media_player', service: 'turn_off', entityId: on.map((m) => m.entityId) });
      on.forEach((m) => summary.push(copy.away.media(m.name)));
    }
  }
  const vac = config.vacuum ? entities[config.vacuum.entity] : undefined;
  if (config.away.vacuum && config.vacuum && isAvailable(vac) && vac.state === 'docked') {
    calls.push({ domain: 'vacuum', service: 'start', entityId: config.vacuum.entity });
    summary.push(copy.away.vacuum);
  }
  return { calls, restore, summary };
}
