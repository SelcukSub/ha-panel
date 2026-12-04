import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { vi } from 'vitest';
import { RoomPage } from './RoomPage';
import { ConfigContext } from '../../app/bootstrap';
import { useHome } from '../../data/store';
import { testConfig, testEntities } from '../../test/fixtures';

const scene = (id: string, name: string) => ({ entityId: id, state: 'unknown', attributes: { group_name: 'Salon', name }, lastChanged: '' });

function renderRoom(id = 'living') {
  return render(
    <ConfigContext.Provider value={testConfig}>
      <MemoryRouter initialEntries={[`/room/${id}`]}>
        <Routes><Route path="/room/:id" element={<RoomPage />} /></Routes>
      </MemoryRouter>
    </ConfigContext.Provider>,
  );
}

beforeEach(() => {
  useHome.setState({
    status: 'connected',
    entities: {
      ...testEntities,
      'scene.salon_a': scene('scene.salon_a', 'Odak'),
      'scene.salon_b': scene('scene.salon_b', 'Akşam'),
      'scene.salon_c': scene('scene.salon_c', 'Akşam'),
    },
  });
});

test('dragging brightness sends throttled calls and always the final value', () => {
  const call = vi.fn(async () => {});
  useHome.setState({ call });
  renderRoom();
  const slider = screen.getByRole('slider', { name: 'Parlaklık' });
  for (const v of [60, 55, 50, 45, 40]) fireEvent.change(slider, { target: { value: String(v) } });
  expect(call).toHaveBeenCalledTimes(1);
  fireEvent.pointerUp(slider);
  expect(call).toHaveBeenLastCalledWith({ domain: 'light', service: 'turn_on', entityId: 'light.salon', data: { brightness_pct: 40 } });
});

test('scenes are de-duplicated by name and activate', () => {
  const call = vi.fn(async () => {});
  useHome.setState({ call });
  renderRoom();
  expect(screen.getAllByRole('button', { name: /Akşam/ })).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: /Odak/ }));
  expect(call).toHaveBeenCalledWith({ domain: 'scene', service: 'turn_on', entityId: 'scene.salon_a' });
});

test('unknown room shows not found', () => {
  renderRoom('nope');
  expect(screen.getByText('Bulunamadı')).toBeInTheDocument();
});

test('lamp toggle turns a single lamp off', () => {
  const call = vi.fn(async () => {});
  useHome.setState({ call });
  renderRoom();
  fireEvent.click(screen.getByRole('switch', { name: 'Spot 1' }));
  expect(call).toHaveBeenCalledWith({ domain: 'light', service: 'turn_off', entityId: ['light.tv_l'] });
});

test('brightness falls back to the lamps when the light group is missing', () => {
  const call = vi.fn(async () => {});
  const { ['light.salon']: _gone, ...entities } = useHome.getState().entities;
  useHome.setState({ call, entities });
  renderRoom();
  fireEvent.change(screen.getByRole('slider', { name: 'Parlaklık' }), { target: { value: '30' } });
  expect(call).toHaveBeenCalledWith({ domain: 'light', service: 'turn_on', entityId: ['light.tv_l', 'light.tv_r'], data: { brightness_pct: 30 } });
});

test('a new drag right after release does not snap back to the old value', () => {
  vi.useFakeTimers();
  useHome.setState({ call: vi.fn(async () => {}) });
  renderRoom();
  const slider = screen.getByRole('slider', { name: 'Parlaklık' });
  fireEvent.change(slider, { target: { value: '40' } });
  fireEvent.pointerUp(slider);
  act(() => { vi.advanceTimersByTime(500); });
  fireEvent.change(slider, { target: { value: '30' } });
  act(() => { vi.advanceTimersByTime(700); });
  expect(slider).toHaveValue('30');
  vi.useRealTimers();
});

test('brightness and colour temperature are throttled separately', () => {
  const call = vi.fn(async () => {});
  useHome.setState({ call });
  renderRoom();
  fireEvent.change(screen.getByRole('slider', { name: 'Parlaklık' }), { target: { value: '40' } });
  fireEvent.change(screen.getByRole('slider', { name: 'Renk sıcaklığı' }), { target: { value: '4000' } });
  expect(call).toHaveBeenCalledTimes(2);
});
