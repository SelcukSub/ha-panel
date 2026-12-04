import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { DevicesPage } from './DevicesPage';
import { ConfigContext } from '../../app/bootstrap';
import { useHome } from '../../data/store';
import { parseConfig } from '../../config/load';

const parsed = parseConfig({
  rooms: [{ id: 'living', name: 'Salon', icon: 'sofa' }],
  vacuum: { entity: 'vacuum.r', name: 'Süpürge', map: 'image.map', mode: 'select.mode', mopAttached: 'binary_sensor.mop', rooms: [{ id: 1, name: 'Salon' }, { id: 2, name: 'Mutfak' }] },
  media: [{ entity: 'media_player.tv', name: 'Salon TV' }],
  plugs: [{ entity: 'switch.p', name: 'Salon girişi', power: 'sensor.pw', countdown: 'number.cd' }],
});
if (!parsed.ok) throw new Error('bad config');
const config = parsed.config;
const e = (entityId: string, state: string, attributes: Record<string, unknown> = {}) => ({ entityId, state, attributes, lastChanged: '' });

beforeEach(() => useHome.setState({
  status: 'connected',
  call: vi.fn(async () => {}),
  entities: {
    'vacuum.r': e('vacuum.r', 'docked', { fan_speed: 'quiet' }),
    'select.mode': e('select.mode', 'vacuum'),
    'binary_sensor.mop': e('binary_sensor.mop', 'off'),
    'media_player.tv': e('media_player.tv', 'off', { source_list: ['TV', 'HDMI'] }),
    'switch.p': e('switch.p', 'on'),
    'sensor.pw': e('sensor.pw', '50'),
    'number.cd': e('number.cd', '0'),
  },
}));

const renderPage = () => render(<ConfigContext.Provider value={config}><MemoryRouter><DevicesPage /></MemoryRouter></ConfigContext.Provider>);

test('without room selection the vacuum cleans the whole home', () => {
  const call = vi.fn(async () => {});
  useHome.setState({ call });
  renderPage();
  fireEvent.click(screen.getByRole('button', { name: 'Tüm evi temizle' }));
  expect(call).toHaveBeenCalledWith({ domain: 'vacuum', service: 'start', entityId: 'vacuum.r' });
});

test('selected rooms become a segment clean', () => {
  const call = vi.fn(async () => {});
  useHome.setState({ call });
  renderPage();
  fireEvent.click(screen.getByRole('button', { name: 'Mutfak' }));
  fireEvent.click(screen.getByRole('button', { name: '1 odayı temizle' }));
  expect(call).toHaveBeenCalledWith(expect.objectContaining({ service: 'send_command', data: { command: 'app_segment_clean', params: [{ segments: [2], repeat: 1 }] } }));
  // The selection is spent once cleaning starts.
  expect(screen.getByRole('button', { name: 'Tüm evi temizle' })).toBeInTheDocument();
});

test('a tv without a known source reads just "açık"', () => {
  useHome.setState({ entities: { ...useHome.getState().entities, 'media_player.tv': e('media_player.tv', 'on', {}) } });
  renderPage();
  expect(within(screen.getByRole('region', { name: 'Salon TV' })).getByText(/açık$/)).toHaveTextContent(/^açık$/);
});

test('tv controls are disabled while the tv is off', () => {
  renderPage();
  const tv = screen.getByRole('region', { name: 'Salon TV' });
  expect(within(tv).getByRole('radio', { name: 'HDMI' })).toBeDisabled();
  expect(within(tv).getByRole('button', { name: 'Sesi artır' })).toBeDisabled();
});

test('plug toggle and live watts', () => {
  const call = vi.fn(async () => {});
  useHome.setState({ call });
  renderPage();
  expect(screen.getByText('Şu an 50 W çekiliyor')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('switch', { name: 'Salon girişi prizini aç veya kapat' }));
  expect(call).toHaveBeenCalledWith({ domain: 'switch', service: 'turn_off', entityId: 'switch.p' });
});

test('tv controls stay disabled until the tv really reports on', () => {
  renderPage();
  const tv = screen.getByRole('region', { name: 'Salon TV' });
  fireEvent.click(within(tv).getByRole('button', { name: 'Salon TV aç veya kapat' }));
  expect(within(tv).getByRole('radio', { name: 'HDMI' })).toBeDisabled();
});

test('a vacuum error is shown in the alert colour', () => {
  useHome.setState({ entities: { ...useHome.getState().entities, 'vacuum.r': e('vacuum.r', 'error') } });
  renderPage();
  expect(screen.getByText('Hata')).toHaveClass('text-alert');
});

test('plug timer: pick a duration, then see and cancel it', () => {
  const call = vi.fn(async () => {});
  useHome.setState({ call });
  const { rerender } = renderPage();
  fireEvent.click(screen.getByRole('button', { name: 'Salon girişi zamanlayıcı' }));
  fireEvent.click(screen.getByRole('button', { name: '1 sa' }));
  expect(call).toHaveBeenCalledWith({ domain: 'number', service: 'set_value', entityId: 'number.cd', data: { value: 3600 } });

  useHome.setState({ entities: { ...useHome.getState().entities, 'number.cd': { entityId: 'number.cd', state: '3600', attributes: {}, lastChanged: new Date().toISOString() } } });
  rerender(<ConfigContext.Provider value={config}><MemoryRouter><DevicesPage /></MemoryRouter></ConfigContext.Provider>);
  expect(screen.getByText(/Kapanış \d\d:\d\d/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Salon girişi zamanlayıcı' }));
  fireEvent.click(screen.getByRole('button', { name: 'İptal' }));
  expect(call).toHaveBeenLastCalledWith({ domain: 'number', service: 'set_value', entityId: 'number.cd', data: { value: 0 } });
});

test('the vacuum map opens full size from the live HA image', () => {
  useHome.setState({ entities: { ...useHome.getState().entities, 'image.map': e('image.map', '2026-09-29T08:00:00Z', { entity_picture: '/api/image_proxy/image.map?token=t1' }) } });
  renderPage();
  fireEvent.click(screen.getByRole('button', { name: 'Harita' }));
  const dialog = screen.getByRole('dialog', { name: 'Süpürge haritası' });
  expect(within(dialog).getByRole('img', { name: 'Süpürge haritası' })).toHaveAttribute('src', '/api/image_proxy/image.map?token=t1');
});

test('no map button when HA has no map image', () => {
  renderPage();
  expect(screen.queryByRole('button', { name: 'Harita' })).toBeNull();
});
