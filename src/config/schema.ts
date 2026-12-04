import { z } from 'zod';

export const ICONS = ['sofa', 'kitchen', 'bed', 'star', 'door', 'leaf', 'bath', 'sunrise', 'moon', 'power', 'vacuum'] as const;
export type IconName = (typeof ICONS)[number];

const entityId = z.string().regex(/^[a-z_]+\.[a-z0-9_]+$/, 'Invalid entity id');
const entityRef = z.union([entityId, z.object({ entity: entityId, attribute: z.string().min(1) })]);

/**
 * Day/night heating helpers the panel edits; an HA automation applies them to the valves.
 * Times are input_datetime (not schedule) because a non-admin HA user cannot edit schedules.
 */
const heatingProgram = z.object({
  /** input_number, °C */
  dayTemp: entityId,
  nightTemp: entityId,
  /** input_datetime, time only */
  dayStart: entityId,
  nightStart: entityId,
  /** binary_sensor, on = day program */
  active: entityId,
});

const room = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  icon: z.enum(ICONS),
  lightGroup: entityId.optional(),
  lights: z.array(entityId).default([]),
  temperature: entityRef.optional(),
  humidity: entityRef.optional(),
  window: entityId.optional(),
  climate: z.array(entityId).default([]),
  heatingProgram: heatingProgram.optional(),
  devices: z.array(entityId).default([]),
});

const opening = z.object({ entity: entityId, name: z.string().min(1), kind: z.enum(['door', 'window']).default('window') });

const vacuum = z.object({
  entity: entityId,
  name: z.string().min(1).default('Robot vacuum'),
  /** HA image entity with the live map (Roborock: image.<name>_map_0). */
  map: entityId.optional(),
  mode: entityId.optional(),
  mopAttached: entityId.optional(),
  battery: entityId.optional(),
  lastCleanEnd: entityId.optional(),
  lastCleanArea: entityId.optional(),
  lastCleanMinutes: entityId.optional(),
  maintenance: z.array(z.object({ entity: entityId, name: z.string().min(1) })).default([]),
  rooms: z.array(z.object({ id: z.number().int(), name: z.string().min(1) })).default([]),
});

const media = z.object({
  entity: entityId,
  name: z.string().min(1),
  model: z.string().optional(),
  /** Key-press remote of the same TV (arrows, back, home, channels). */
  remote: entityId.optional(),
  /** DLNA renderer of the same TV; plays radio streams. Only available while the TV is on. */
  renderer: entityId.optional(),
});
const radio = z.object({ name: z.string().min(1), /** Radio Browser station uuid. */ id: z.string().min(1) });

const plug = z.object({ entity: entityId, name: z.string().min(1), power: entityId.optional(), energy: entityId.optional(), countdown: entityId.optional() });

const routine = z.object({
  label: z.string().min(1),
  icon: z.enum(ICONS),
  service: z.string().regex(/^[a-z_]+\.[a-z0-9_]+$/),
  target: entityId,
});

const notificationKind = z.enum(['battery', 'zigbee', 'backup', 'door', 'leftOpen']);

export const panelConfigSchema = z
  .object({
    locale: z.enum(['en', 'tr']).default('en'),
    /** Currency symbol for energy cost estimates. Defaults by locale (€ for en, ₺ for tr). */
    currency: z.string().min(1).max(4).optional(),
    weather: entityId.optional(),
    persons: z.array(entityId).default([]),
    rooms: z.array(room).min(1),
    hidden: z.array(entityId).default([]),
    routines: z.array(routine).default([]),
    energy: z.array(entityId).default([]),
    /** Electricity price in TL/kWh for cost estimates. */
    energyPrice: z.number().positive().default(3.5),
    shoppingList: entityId.optional(),
    openings: z.array(opening).default([]),
    vacuum: vacuum.optional(),
    media: z.array(media).default([]),
    radios: z.array(radio).default([]),
    plugs: z.array(plug).default([]),
    outdoorRooms: z.array(z.string()).default([]),
    /** Display names for entities whose HA names are technical (e.g. battery sensors). */
    labels: z.record(z.string(), z.string()).default({}),
    /** Rechargeable devices (phones, vacuums) that should not appear in the battery list. */
    batteryExclude: z.array(entityId).default([]),
    system: z.object({ zigbeeBridge: entityId.optional(), backup: entityId.optional() }).default({}),
    /** HA automations that push to a phone (ha/automations); listed on the System screen with a toggle. */
    notifications: z.array(z.object({ entity: entityId, kind: notificationKind })).default([]),
    away: z.object({ lights: z.boolean().default(true), media: z.boolean().default(true), vacuum: z.boolean().default(true) })
      .default({ lights: true, media: true, vacuum: true }),
    screensaver: z
      .object({
        idleMinutes: z.number().positive().default(3),
        nightStart: z.string().regex(/^\d\d:\d\d$/).default('23:00'),
        nightEnd: z.string().regex(/^\d\d:\d\d$/).default('06:30'),
      })
      .default({ idleMinutes: 3, nightStart: '23:00', nightEnd: '06:30' }),
  })
  .refine((c) => new Set(c.rooms.map((r) => r.id)).size === c.rooms.length, {
    message: 'Room ids must be unique',
    path: ['rooms'],
  });

export type PanelConfig = z.infer<typeof panelConfigSchema>;
export type NotificationKind = PanelConfig['notifications'][number]['kind'];
export type RoomConfig = PanelConfig['rooms'][number];
export type Routine = PanelConfig['routines'][number];
export type Opening = PanelConfig['openings'][number];
export type VacuumConfig = NonNullable<PanelConfig['vacuum']>;
export type MediaConfig = PanelConfig['media'][number];
export type RadioConfig = PanelConfig['radios'][number];
export type PlugConfig = PanelConfig['plugs'][number];
export type EntityRef = NonNullable<RoomConfig['temperature']>;
export type HeatingProgramConfig = NonNullable<RoomConfig['heatingProgram']>;
