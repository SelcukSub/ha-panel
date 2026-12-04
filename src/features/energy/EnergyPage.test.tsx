import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { EnergyPage } from './EnergyPage';
import { ConfigContext } from '../../app/bootstrap';
import { useHome } from '../../data/store';
import { parseConfig } from '../../config/load';
import type { StatisticsMap } from '../../data/source';

const parsed = parseConfig({
  rooms: [{ id: 'living', name: 'Salon', icon: 'sofa' }],
  energyPrice: 4,
  plugs: [{ entity: 'switch.p', name: 'Salon girişi', power: 'sensor.pw', energy: 'sensor.pe' }],
});
if (!parsed.ok) throw new Error('bad config');
const today = new Date();
const at = (daysAgo: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - daysAgo).toISOString();

beforeEach(() => useHome.setState({
  status: 'connected',
  entities: {
    'switch.p': { entityId: 'switch.p', state: 'on', attributes: {}, lastChanged: '' },
    'sensor.pw': { entityId: 'sensor.pw', state: '36', attributes: {}, lastChanged: '' },
  },
  getStatistics: vi.fn(async () => ({ 'sensor.pe': [{ start: at(1), change: 0.5 }, { start: at(0), change: 0.25 }] })),
}));

const renderPage = () => render(<ConfigContext.Provider value={parsed.ok ? parsed.config : undefined!}><MemoryRouter><EnergyPage /></MemoryRouter></ConfigContext.Provider>);

test('shows today, week, cost and a bar per day', async () => {
  renderPage();
  await waitFor(() => expect(screen.getByTestId('today-kwh')).toHaveTextContent('0,25 kWh'));
  expect(screen.getByTestId('week-kwh')).toHaveTextContent('0,75 kWh');
  expect(screen.getByTestId('week-cost')).toHaveTextContent('₺3,00');
  expect(screen.getAllByRole('button', { name: /kWh|veri yok/ })).toHaveLength(7);
});

test('tapping a bar shows that day', async () => {
  renderPage();
  const bars = await screen.findAllByRole('button', { name: /kWh|veri yok/ });
  fireEvent.click(bars[5]);
  expect(screen.getByTestId('selected-day')).toHaveTextContent('0,50 kWh');
});

test('today view shows average power per completed hour and plugs show live watts', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 8, 30, 14, 20));
  const local = (d: number, h = 0) => new Date(2026, 8, d, h).toISOString();
  useHome.setState({
    getStatistics: vi.fn(async (_ids: string[], _start: Date, period: 'hour' | 'day'): Promise<StatisticsMap> => (period === 'hour'
      ? { 'sensor.pw': [{ start: local(30, 13), change: null, mean: 36.4 }] }
      : { 'sensor.pe': [{ start: local(29), change: 0.5 }, { start: local(30), change: 0.06 }] })),
  });
  renderPage();
  await screen.findAllByRole('button', { name: /kWh|veri yok/ });
  expect(screen.getByTestId('plug-row')).toHaveTextContent('36 W');
  fireEvent.click(screen.getByRole('radio', { name: 'Bugün' }));
  expect(screen.getAllByRole('button', { name: /Wh|veri yok/ })).toHaveLength(14);
  expect(screen.getByTestId('selected-day')).toHaveTextContent('13:00–14:00 · ort. 36 W · 36 Wh');
  expect(screen.getByRole('region', { name: 'Prizlere göre (bugün)' })).toHaveTextContent('0,06 kWh');
  vi.useRealTimers();
});
