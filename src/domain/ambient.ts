import type { EntityMap } from '../data/source';
import type { PanelConfig } from '../config/schema';
import type { IconKey } from '../ui/Icon';
import { readNumber } from './entities';
import { roomSummary } from './rooms';
import { valveState } from './climate';
import { comfortLabel } from './comfort';
import { statusChips } from './chips';
import { copy } from '../i18n';

export interface AmbientRoom {
  id: string;
  name: string;
  temperature: number | null;
  humidity: number | null;
  heating: boolean;
  comfort: { label: string; ok: boolean } | null;
}

/** Indoor rooms that report a temperature; sensorless rooms would only add dashes to an idle screen. */
export function ambientRooms(config: PanelConfig, entities: EntityMap): AmbientRoom[] {
  return config.rooms
    .filter((r) => !config.outdoorRooms.includes(r.id))
    .map((r) => ({ r, s: roomSummary(r, entities, config.hidden, config.labels) }))
    .filter(({ s }) => s.temperatureState !== 'none')
    .map(({ r, s }) => ({
      id: r.id,
      name: r.name,
      temperature: s.temperature,
      humidity: s.humidity,
      heating: r.climate.some((id) => valveState(entities, id, s.temperature, '').heating),
      comfort: comfortLabel(s.humidity),
    }));
}

export interface AmbientItem { id: string; icon: IconKey; text: string }

const CHIP_ICONS: Record<string, IconKey> = { heating: 'thermo', vacuum: 'vacuum', system: 'alert' };

/** One quiet line for the screensaver; people and sunset already have their own place there. */
export function ambientSummary(config: PanelConfig, entities: EntityMap, now: Date): AmbientItem[] {
  const items: AmbientItem[] = [];
  const chips = statusChips(config, entities, now).filter((c) => !c.id.startsWith('person.') && c.id !== 'sun');
  const heating = chips.find((c) => c.id === 'heating');
  if (heating) items.push({ id: heating.id, icon: 'thermo', text: heating.label });

  const lightsOn = config.rooms
    .map((r) => roomSummary(r, entities, config.hidden, config.labels).lightsOn)
    .reduce((a, b) => a + b, 0);
  if (lightsOn > 0) items.push({ id: 'lights', icon: 'bulb', text: copy.screensaver.lightsOn(lightsOn) });

  for (const c of chips) {
    if (c.id === 'heating') continue;
    items.push({ id: c.id, icon: CHIP_ICONS[c.id] ?? 'speaker', text: c.label });
  }

  const watts = config.plugs.map((p) => readNumber(entities, p.power) ?? 0).reduce((a, b) => a + b, 0);
  if (watts >= 1) items.push({ id: 'power', icon: 'bolt', text: copy.screensaver.power(Math.round(watts)) });

  const open = config.shoppingList ? readNumber(entities, config.shoppingList) : null;
  if (open) items.push({ id: 'shopping', icon: 'cart', text: copy.screensaver.shopping(open) });
  return items;
}
