import type { EntityMap } from '../data/source';
import type { PanelConfig } from '../config/schema';
import { parseConfig } from '../config/load';

const cfg = parseConfig({
  weather: 'weather.home',
  energy: ['sensor.p1', 'sensor.p2'],
  routines: [
    { label: 'Sabah', icon: 'sunrise', service: 'automation.trigger', target: 'automation.morning' },
    { label: 'Eksik', icon: 'moon', service: 'automation.trigger', target: 'automation.missing' },
  ],
  rooms: [
    { id: 'living', name: 'Salon', icon: 'sofa', lightGroup: 'light.salon', lights: ['light.tv_l', 'light.tv_r'],
      temperature: 'sensor.salon_t', humidity: 'sensor.salon_h', window: 'binary_sensor.salon_w' },
    { id: 'kitchen', name: 'Mutfak', icon: 'kitchen', lights: ['light.k_led', 'switch.k_relay', 'light.k_missing'],
      temperature: { entity: 'climate.k', attribute: 'current_temperature' } },
    { id: 'office', name: 'Çalışma Odası', icon: 'star', lights: [] },
  ],
});
if (!cfg.ok) throw new Error(cfg.issues.join('\n'));
export const testConfig: PanelConfig = cfg.config;

const e = (entityId: string, state: string, attributes: Record<string, unknown> = {}) => ({
  entityId, state, attributes, lastChanged: '2026-09-27T16:00:00Z',
});

export const testEntities: EntityMap = {
  'weather.home': e('weather.home', 'cloudy', { temperature: 18.9 }),
  'light.salon': e('light.salon', 'on', { brightness: 255, color_temp_kelvin: 2700, friendly_name: 'Salon' }),
  'light.tv_l': e('light.tv_l', 'on', { brightness: 255, color_temp_kelvin: 2700, friendly_name: 'Spot 1' }),
  'light.tv_r': e('light.tv_r', 'on', { brightness: 128, color_temp_kelvin: 2700, friendly_name: 'Spot 2' }),
  'sensor.salon_t': e('sensor.salon_t', '24.7', { unit_of_measurement: '°C' }),
  'sensor.salon_h': e('sensor.salon_h', '54'),
  'binary_sensor.salon_w': e('binary_sensor.salon_w', 'on', { friendly_name: 'Salon penceresi' }),
  'light.k_led': e('light.k_led', 'off', { friendly_name: 'Mutfak LED' }),
  'switch.k_relay': e('switch.k_relay', 'unavailable', { friendly_name: 'Mutfak Spot 2' }),
  'sensor.p1': e('sensor.p1', '40'),
  'sensor.p2': e('sensor.p2', '5'),
  'automation.morning': e('automation.morning', 'on'),
  'climate.k': e('climate.k', 'heat', { current_temperature: 26.3, temperature: 8 }),
};
