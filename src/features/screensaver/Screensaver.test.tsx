import { render, screen, fireEvent } from '@testing-library/react';
import { vi } from 'vitest';
import { Screensaver } from './Screensaver';
import { ConfigContext } from '../../app/bootstrap';
import { useHome } from '../../data/store';
import { testConfig, testEntities } from '../../test/fixtures';

test('shows clock, weather and alerts, and a tap wakes without reaching the page', () => {
  useHome.setState({ status: 'connected', entities: testEntities, callServiceWithResponse: vi.fn(async () => ({ 'weather.home': { forecast: [] } })) });
  const onWake = vi.fn();
  const behind = vi.fn();
  render(
    <ConfigContext.Provider value={testConfig}>
      <button type="button" onClick={behind}>arka</button>
      <Screensaver onWake={onWake} />
    </ConfigContext.Provider>,
  );
  expect(screen.getByTestId('screensaver-clock')).toBeInTheDocument();
  expect(screen.getByText(/1 pencere açık/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('dialog', { name: 'Ekran koruyucu' }));
  expect(onWake).toHaveBeenCalled();
  expect(behind).not.toHaveBeenCalled();
});

test('shows who is home, since when, and the next sunrise', () => {
  vi.useFakeTimers({ now: new Date('2026-09-27T10:00:00Z'), toFake: ['Date'] });
  useHome.setState({
    status: 'connected',
    entities: { ...testEntities, 'sun.sun': { entityId: 'sun.sun', state: 'below_horizon', attributes: { next_rising: '2026-09-28T04:00:00Z' }, lastChanged: '' }, 'person.s': { entityId: 'person.s', state: 'home', attributes: { friendly_name: 'Alex' }, lastChanged: '2026-09-27T07:30:00Z' } },
    callServiceWithResponse: vi.fn(async () => ({})),
  });
  render(
    <ConfigContext.Provider value={{ ...testConfig, persons: ['person.s'] }}>
      <Screensaver onWake={() => {}} />
    </ConfigContext.Provider>,
  );
  expect(screen.getByText('Alex')).toBeInTheDocument();
  expect(screen.getByText('2 saattir evde')).toBeInTheDocument();
  expect(screen.getByText(/· Gün doğumu \d\d:\d\d$/)).toBeInTheDocument();
  vi.useRealTimers();
});

test('the middle shows indoor room climate and a quiet summary line', () => {
  useHome.setState({ status: 'connected', entities: testEntities, callServiceWithResponse: vi.fn(async () => ({})) });
  render(<ConfigContext.Provider value={testConfig}><Screensaver onWake={() => {}} /></ConfigContext.Provider>);
  const rooms = screen.getAllByTestId('ambient-room');
  expect(rooms.length).toBeGreaterThan(0);
  expect(rooms[0]).toHaveTextContent(/\d+,\d°/);
  expect(screen.queryByText('Sensör kurulacak')).toBeNull();
});
