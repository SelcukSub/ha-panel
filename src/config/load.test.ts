import { parseConfig } from './load';
import real from '../../public/panel.config.json';

const minimal = { rooms: [{ id: 'living', name: 'Salon', icon: 'sofa' }] };

test('fills defaults for a minimal config', () => {
  const r = parseConfig(minimal);
  expect(r.ok).toBe(true);
  if (!r.ok) return;
  expect(r.config.locale).toBe('en');
  expect(r.config.rooms[0].lights).toEqual([]);
  expect(r.config.hidden).toEqual([]);
});

test('accepts an attribute-based temperature source', () => {
  const r = parseConfig({ rooms: [{ ...minimal.rooms[0], temperature: { entity: 'climate.kitchen_radiator', attribute: 'current_temperature' } }] });
  expect(r.ok).toBe(true);
});

test('reports the path of an invalid entity id', () => {
  const r = parseConfig({ rooms: [{ ...minimal.rooms[0], lights: ['light.ok', 'Not An Id'] }] });
  expect(r.ok).toBe(false);
  if (r.ok) return;
  expect(r.issues[0]).toContain('rooms.0.lights.1');
});

test('rejects duplicate room ids', () => {
  const r = parseConfig({ rooms: [minimal.rooms[0], minimal.rooms[0]] });
  expect(r.ok).toBe(false);
});

test('the shipped panel.config.json is valid', () => {
  expect(parseConfig(real)).toMatchObject({ ok: true });
});

test('phase 2 sections default to empty', () => {
  const r = parseConfig(minimal);
  if (!r.ok) throw new Error('expected ok');
  expect(r.config.openings).toEqual([]);
  expect(r.config.plugs).toEqual([]);
  expect(r.config.media).toEqual([]);
  expect(r.config.vacuum).toBeUndefined();
  expect(r.config.outdoorRooms).toEqual([]);
});

test('vacuum room ids must be integers', () => {
  const r = parseConfig({ ...minimal, vacuum: { entity: 'vacuum.x', rooms: [{ id: 1.5, name: 'A' }] } });
  expect(r.ok).toBe(false);
});

test('the shipped config wires all phase 2 sections', () => {
  const r = parseConfig(real);
  if (!r.ok) throw new Error(r.issues.join('\n'));
  expect(r.config.vacuum?.rooms).toHaveLength(5);
  expect(r.config.openings).toHaveLength(4);
  expect(r.config.plugs).toHaveLength(4);
  expect(r.config.outdoorRooms).toEqual(['terrace']);
});

test('hue groups are not listed as lamps next to their own bulbs', () => {
  const r = parseConfig(real);
  if (!r.ok) throw new Error(r.issues.join('\n'));
  const groups = ['light.hall_group', 'light.living_room', 'light.bedroom', 'light.office'];
  for (const room of r.config.rooms) for (const g of groups) expect(room.lights).not.toContain(g);
});

test('the bathroom is its own room and Antre controls only its own light', () => {
  const r = parseConfig(real);
  if (!r.ok) throw new Error(r.issues.join('\n'));
  const bath = r.config.rooms.find((x) => x.name === 'Bathroom');
  expect(bath?.lights).toEqual(['light.bathroom']);
  const hall = r.config.rooms.find((x) => x.id === 'hall');
  expect(hall?.lights).toEqual(['light.hall']);
  expect(hall?.lightGroup).toBeUndefined();
});

const program = (suffix: string) => ({
  dayTemp: `input_number.heating_${suffix}_day`,
  nightTemp: `input_number.heating_${suffix}_night`,
  dayStart: `input_datetime.heating_${suffix}_day_start`,
  nightStart: `input_datetime.heating_${suffix}_night_start`,
  active: `binary_sensor.heating_${suffix}_day`,
});

test('the shipped config wires a heating program to exactly the three heated rooms', () => {
  const r = parseConfig(real);
  if (!r.ok) throw new Error(r.issues.join('\n'));
  const byId = Object.fromEntries(r.config.rooms.map((x) => [x.id, x.heatingProgram]));
  expect(byId.living).toEqual(program('living'));
  expect(byId.kitchen).toEqual(program('kitchen'));
  expect(byId.bedroom).toEqual(program('bedroom'));
  expect(r.config.rooms.filter((x) => x.heatingProgram).map((x) => x.id).sort()).toEqual(['bedroom', 'kitchen', 'living']);
});

test('a config without any heating program (the pre-program live config) still parses', () => {
  const old = structuredClone(real) as { rooms: Record<string, unknown>[] };
  for (const room of old.rooms) delete room.heatingProgram;
  const r = parseConfig(old);
  if (!r.ok) throw new Error(r.issues.join('\n'));
  expect(r.config.rooms.every((x) => x.heatingProgram === undefined)).toBe(true);
});

test('a heating program needs all five valid entity ids', () => {
  const bad = parseConfig({ rooms: [{ ...minimal.rooms[0], heatingProgram: { ...program('salon'), dayStart: 'Gündüz' } }] });
  expect(bad.ok).toBe(false);
  if (!bad.ok) expect(bad.issues[0]).toContain('rooms.0.heatingProgram.dayStart');
  const { active: _active, ...partial } = program('salon');
  expect(parseConfig({ rooms: [{ ...minimal.rooms[0], heatingProgram: partial }] }).ok).toBe(false);
});
