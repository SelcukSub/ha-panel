import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { SystemPage } from './SystemPage';
import { ConfigContext } from '../../app/bootstrap';
import { useHome } from '../../data/store';
import { parseConfig } from '../../config/load';

const parsed = parseConfig({ rooms: [{ id: 'living', name: 'Salon', icon: 'sofa', lights: ['light.off'] }] });
if (!parsed.ok) throw new Error('bad config');
const e = (entityId: string, state: string, attributes: Record<string, unknown> = {}) => ({ entityId, state, attributes, lastChanged: '' });

beforeEach(() => useHome.setState({
  status: 'connected',
  call: vi.fn(async () => {}),
  entities: {
    'light.off': e('light.off', 'unavailable', { friendly_name: 'Spot 3' }),
    'update.npm': e('update.npm', 'on', { friendly_name: 'NPM Update', installed_version: '1', latest_version: '2' }),
    'automation.a': e('automation.a', 'on', { friendly_name: 'Sabah rutini' }),
  },
}));

const renderPage = () => render(<ConfigContext.Provider value={parsed.ok ? parsed.config : undefined!}><MemoryRouter><SystemPage /></MemoryRouter></ConfigContext.Provider>);

test('summarises issues and lists them', () => {
  renderPage();
  expect(screen.getByText('2 konu dikkat istiyor')).toBeInTheDocument();
  expect(screen.getByText('NPM')).toBeInTheDocument();
  expect(screen.getByText('Spot 3')).toBeInTheDocument();
});

test('automation toggle turns it off', () => {
  const call = vi.fn(async () => {});
  useHome.setState({ call });
  renderPage();
  fireEvent.click(screen.getByRole('switch', { name: 'Sabah rutini' }));
  expect(call).toHaveBeenCalledWith({ domain: 'automation', service: 'turn_off', entityId: 'automation.a' });
});

describe('notifications section', () => {
  const withNotify = parseConfig({
    rooms: [{ id: 'living', name: 'Salon', icon: 'sofa', lights: [] }],
    notifications: [
      { entity: 'automation.n_battery', kind: 'battery' },
      { entity: 'automation.n_door', kind: 'door' },
    ],
  });
  if (!withNotify.ok) throw new Error('bad config');
  const renderNotify = () => render(<ConfigContext.Provider value={withNotify.config}><MemoryRouter><SystemPage /></MemoryRouter></ConfigContext.Provider>);

  beforeEach(() => useHome.setState({
    entities: {
      'automation.n_battery': e('automation.n_battery', 'on', { friendly_name: 'Panel bildirimi: Pil düşük' }),
      'automation.n_door': e('automation.n_door', 'off', { friendly_name: 'Panel bildirimi: Dış kapı' }),
      'automation.a': e('automation.a', 'on', { friendly_name: 'Sabah rutini' }),
    },
  }));

  test('shows each notification once, under its Turkish name, outside the automation list', () => {
    renderNotify();
    const section = screen.getByRole('region', { name: 'Telefon bildirimleri' });
    expect(within(section).getByRole('switch', { name: 'Pil düşük' })).toBeChecked();
    expect(within(section).getByRole('switch', { name: 'Dış kapı açıldı' })).not.toBeChecked();
    expect(screen.queryByText('Panel bildirimi: Pil düşük')).not.toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Sabah rutini' })).toBeInTheDocument();
  });

  test('a presence-based notification that is off says location must work first', () => {
    renderNotify();
    expect(screen.getByText('Konum kurulunca açın')).toBeInTheDocument();
  });

  test('toggle turns the notification automation on', () => {
    const call = vi.fn(async () => {});
    useHome.setState({ call });
    renderNotify();
    fireEvent.click(screen.getByRole('switch', { name: 'Dış kapı açıldı' }));
    expect(call).toHaveBeenCalledWith({ domain: 'automation', service: 'turn_on', entityId: 'automation.n_door' });
  });

  test('section is absent when no notifications are configured', () => {
    renderPage();
    expect(screen.queryByRole('region', { name: 'Telefon bildirimleri' })).not.toBeInTheDocument();
  });
});
