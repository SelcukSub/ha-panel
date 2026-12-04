import { render, screen, within } from '@testing-library/react';
import { vi } from 'vitest';
import { WeatherSheet } from './WeatherSheet';
import { useHome } from '../../data/store';

const W = 'weather.home';

test('shows current details and the coming days', async () => {
  useHome.setState({
    status: 'connected',
    entities: { [W]: { entityId: W, state: 'rainy', lastChanged: '', attributes: {
      temperature: 17.3, humidity: 82, uv_index: 6, pressure: 1022, wind_bearing: 21, wind_speed: 20.9 } } },
    callServiceWithResponse: vi.fn(async () => ({ [W]: { forecast: [
      { datetime: '2026-09-30T10:00:00+00:00', condition: 'sunny', temperature: 22, templow: 13, precipitation: 0 },
      { datetime: '2026-10-01T10:00:00+00:00', condition: 'rainy', temperature: 18, templow: 12, precipitation: 4.2 },
    ] } })),
  });
  render(<WeatherSheet entityId={W} onClose={() => {}} />);
  const dialog = screen.getByRole('dialog', { name: 'Hava durumu' });
  expect(within(dialog).getByText('%82')).toBeInTheDocument();
  expect(within(dialog).getByText('Rüzgâr · Kuzey')).toBeInTheDocument();
  expect(within(dialog).getByText('21 km/sa')).toBeInTheDocument();
  expect(within(dialog).getByText('1022 hPa')).toBeInTheDocument();
  expect(within(dialog).getByText('6 · Yüksek')).toBeInTheDocument();
  const days = await within(dialog).findAllByRole('listitem');
  expect(days).toHaveLength(2);
  expect(days[1]).toHaveTextContent('4,2 mm');
});
