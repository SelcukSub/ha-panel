import { render, screen, within, act, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { vi } from 'vitest';
import { HomePage } from './HomePage';
import { Toaster } from '../../ui/Toaster';
import { ConfigContext } from '../../app/bootstrap';
import { useHome } from '../../data/store';
import { testConfig, testEntities } from '../../test/fixtures';

function renderHome() {
  return render(
    <ConfigContext.Provider value={testConfig}>
      <MemoryRouter><HomePage /></MemoryRouter>
    </ConfigContext.Provider>,
  );
}

beforeEach(() => useHome.setState({ status: 'connected', entities: testEntities }));

test('shows summary, window alert and room cards from live state', () => {
  renderHome();
  expect(screen.getByText(/Salon: ışıklar açık\. İçerisi 25,5°, dışarısı 18,9°\./)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /1 pencere açık/ })).toBeInTheDocument();
  const salon = screen.getByRole('article', { name: 'Salon' });
  expect(within(salon).getByText('24,7° · %54 nem')).toBeInTheDocument();
});

test('a room with a missing lamp still renders', () => {
  renderHome();
  expect(screen.getByRole('article', { name: 'Mutfak' })).toBeInTheDocument();
});

test('room power turns the lit room off', async () => {
  const call = vi.fn(async () => {});
  useHome.setState({ call });
  renderHome();
  await userEvent.click(screen.getByRole('button', { name: 'Salon ışıklarını kapat' }));
  expect(call).toHaveBeenCalledWith({ domain: 'light', service: 'turn_off', entityId: ['light.tv_l', 'light.tv_r'] });
});

test('controls are disabled while disconnected', () => {
  useHome.setState({ status: 'disconnected' });
  renderHome();
  expect(screen.getByRole('button', { name: 'Salon ışıklarını kapat' })).toBeDisabled();
});

test('an offline temperature sensor is labelled offline, not "to be installed"', () => {
  useHome.setState({ entities: { ...testEntities, 'sensor.salon_t': { ...testEntities['sensor.salon_t'], state: 'unavailable' } } });
  renderHome();
  const salon = screen.getByRole('article', { name: 'Salon' });
  expect(within(salon).getByText('—° · çevrimdışı')).toBeInTheDocument();
});

test('a routine whose target does not exist is disabled', () => {
  renderHome();
  expect(screen.getByRole('button', { name: 'Sabah' })).toBeEnabled();
  expect(screen.getByRole('button', { name: /Eksik/ })).toBeDisabled();
});

test('energy shows a dash instead of a partial sum when a meter is offline', () => {
  renderHome();
  expect(screen.getByText('45 W')).toBeInTheDocument();
  act(() => useHome.setState({ entities: { ...testEntities, 'sensor.p2': { ...testEntities['sensor.p2'], state: 'unavailable' } } }));
  expect(screen.getByText('— W')).toBeInTheDocument();
});

test('the greeting is the page title at the top, next to the clock', () => {
  renderHome();
  const headings = screen.getAllByRole('heading', { level: 1 });
  expect(headings).toHaveLength(1);
  expect(headings[0].textContent).toMatch(/^(Günaydın|İyi günler|İyi akşamlar|İyi geceler)$/);
  expect(headings[0].closest('header')).not.toBeNull();
});

test('a temperature that has not updated for hours says how old it is', () => {
  const old = new Date(Date.now() - 3 * 3600_000).toISOString();
  useHome.setState({ entities: { ...testEntities, 'sensor.salon_t': { ...testEntities['sensor.salon_t'], lastUpdated: old } } });
  renderHome();
  expect(within(screen.getByRole('article', { name: 'Salon' })).getByText(/3 sa önce/)).toBeInTheDocument();
});

test('"Evden çıkıyorum" asks first, then runs and offers undo', async () => {
  const call = vi.fn(async () => {});
  useHome.setState({ call });
  render(
    <ConfigContext.Provider value={testConfig}>
      <MemoryRouter><HomePage /><Toaster /></MemoryRouter>
    </ConfigContext.Provider>,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Evden çıkıyorum' }));
  const dialog = screen.getByRole('dialog', { name: 'Evden çıkıyorum' });
  expect(within(dialog).getByText('2 ışık kapanacak')).toBeInTheDocument();
  expect(call).not.toHaveBeenCalled();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Başlat' }));
  expect(call).toHaveBeenCalledWith({ domain: 'light', service: 'turn_off', entityId: ['light.tv_l', 'light.tv_r'] });
  await userEvent.click(screen.getByRole('button', { name: 'Geri al' }));
  expect(call).toHaveBeenLastCalledWith({ domain: 'light', service: 'turn_on', entityId: ['light.tv_l', 'light.tv_r'] });
});

describe('long-press quick controls', () => {
  function renderWithRoutes() {
    return render(
      <ConfigContext.Provider value={testConfig}>
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/room/:id" element={<p>oda sayfası</p>} />
          </Routes>
        </MemoryRouter>
      </ConfigContext.Provider>,
    );
  }

  test('holding a room card opens its quick controls without navigating', () => {
    vi.useFakeTimers();
    renderWithRoutes();
    const card = screen.getByRole('article', { name: 'Salon' });
    fireEvent.pointerDown(card);
    act(() => { vi.advanceTimersByTime(450); });
    fireEvent.pointerUp(card);
    fireEvent.click(within(card).getByRole('link', { name: /Salon/ }));
    expect(screen.getByRole('dialog', { name: 'Salon' })).toBeInTheDocument();
    expect(screen.queryByText('oda sayfası')).toBeNull();
    vi.useRealTimers();
  });

  test('a short tap still opens the room page', () => {
    renderWithRoutes();
    const card = screen.getByRole('article', { name: 'Salon' });
    fireEvent.pointerDown(card);
    fireEvent.pointerUp(card);
    fireEvent.click(within(card).getByRole('link', { name: /Salon/ }));
    expect(screen.getByText('oda sayfası')).toBeInTheDocument();
  });

  test('the quick brightness slider controls the room', () => {
    vi.useFakeTimers();
    const call = vi.fn(async () => {});
    useHome.setState({ call });
    renderWithRoutes();
    const card = screen.getByRole('article', { name: 'Salon' });
    fireEvent.pointerDown(card);
    act(() => { vi.advanceTimersByTime(450); });
    fireEvent.pointerUp(card);
    fireEvent.change(within(screen.getByRole('dialog', { name: 'Salon' })).getByRole('slider', { name: 'Parlaklık' }), { target: { value: '30' } });
    expect(call).toHaveBeenCalledWith({ domain: 'light', service: 'turn_on', entityId: 'light.salon', data: { brightness_pct: 30 } });
    vi.useRealTimers();
  });
});

test('status chips link to the screen behind each state', () => {
  useHome.setState({ entities: { ...testEntities, 'update.core': { entityId: 'update.core', state: 'on', attributes: {}, lastChanged: '2026-09-27T16:00:00Z' } } });
  renderHome();
  const chips = screen.getByRole('navigation', { name: 'Evin durumu' });
  expect(within(chips).getByRole('link', { name: /^Sistem: \d+ uyarı$/ })).toHaveAttribute('href', '/system');
});

test('the shopping tile shows the open count and opens the list', async () => {
  useHome.setState({
    entities: { ...testEntities, 'todo.shopping_list': { entityId: 'todo.shopping_list', state: '3', attributes: {}, lastChanged: '2026-09-27T16:00:00Z' } },
    callServiceWithResponse: vi.fn(async () => ({})),
  });
  render(
    <ConfigContext.Provider value={{ ...testConfig, shoppingList: 'todo.shopping_list' }}>
      <MemoryRouter><HomePage /></MemoryRouter>
    </ConfigContext.Provider>,
  );
  await userEvent.click(screen.getByRole('button', { name: /Alışveriş listesi.*3 ürün/ }));
  expect(screen.getByRole('dialog', { name: 'Alışveriş listesi' })).toBeInTheDocument();
});

test('the weather chip opens the detailed forecast', async () => {
  useHome.setState({ callServiceWithResponse: vi.fn(async () => ({})) });
  renderHome();
  await userEvent.click(screen.getByRole('button', { name: /18,9°/ }));
  expect(screen.getByRole('dialog', { name: 'Hava durumu' })).toBeInTheDocument();
});
