import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { SecurityPage } from './SecurityPage';
import { ConfigContext } from '../../app/bootstrap';
import { useHome } from '../../data/store';
import { parseConfig } from '../../config/load';

const parsed = parseConfig({
  persons: ['person.s'],
  rooms: [{ id: 'living', name: 'Salon', icon: 'sofa' }],
  openings: [{ entity: 'binary_sensor.door', name: 'Dış kapı', kind: 'door' }, { entity: 'binary_sensor.win', name: 'Salon penceresi' }],
  batteryExclude: ['sensor.phone_battery'],
  labels: { 'sensor.low_battery': 'Salon sensörü' },
});
if (!parsed.ok) throw new Error('bad config');
const e = (entityId: string, state: string, attributes: Record<string, unknown> = {}) => ({ entityId, state, attributes, lastChanged: new Date().toISOString() });

beforeEach(() => useHome.setState({
  status: 'connected',
  entities: {
    'binary_sensor.door': e('binary_sensor.door', 'off'),
    'binary_sensor.win': e('binary_sensor.win', 'on'),
    'person.s': e('person.s', 'not_home', { friendly_name: 'Alex' }),
    'sensor.low_battery': e('sensor.low_battery', '20', { device_class: 'battery' }),
    'sensor.phone_battery': e('sensor.phone_battery', '5', { device_class: 'battery' }),
  },
}));

function renderPage() {
  return render(<ConfigContext.Provider value={parsed.ok ? parsed.config : undefined!}><MemoryRouter><SecurityPage /></MemoryRouter></ConfigContext.Provider>);
}

test('summary, openings and low battery render even when the logbook fails', async () => {
  useHome.setState({ getLogbook: vi.fn(async () => { throw new Error('old HA'); }) });
  renderPage();
  expect(screen.getByRole('heading', { name: 'Evde kimse yok, 1 açık kapı/pencere' })).toBeInTheDocument();
  expect(screen.getByText('Salon sensörü')).toBeInTheDocument();
  expect(screen.queryByText(/phone/i)).toBeNull();
  await waitFor(() => expect(screen.getByText('Geçmiş şu an alınamıyor.')).toBeInTheDocument());
});

test('timeline shows logbook events', async () => {
  const now = new Date();
  const at = (min: number) => new Date(now.getTime() - min * 60000).toISOString();
  useHome.setState({ getLogbook: vi.fn(async () => [
    { entityId: 'binary_sensor.door', state: 'on', when: at(10) },
    { entityId: 'binary_sensor.door', state: 'off', when: at(8) },
  ]) });
  renderPage();
  await waitFor(() => expect(screen.getByText('Dış kapı açıldı')).toBeInTheDocument());
  expect(screen.getByText('2 dakika sonra kapandı')).toBeInTheDocument();
});

test('the timeline says it is loading until the logbook answers', () => {
  useHome.setState({ getLogbook: vi.fn(() => new Promise<never>(() => {})) });
  renderPage();
  expect(screen.getByText('Yükleniyor…')).toBeInTheDocument();
});
