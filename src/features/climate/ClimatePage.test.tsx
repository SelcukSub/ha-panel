import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { ClimatePage } from './ClimatePage';
import { ConfigContext } from '../../app/bootstrap';
import { useHome } from '../../data/store';
import { parseConfig } from '../../config/load';
import type { EntityMap } from '../../data/source';

const parsed = parseConfig({
  outdoorRooms: ['balcony'],
  rooms: [
    { id: 'living', name: 'Salon', icon: 'sofa', temperature: 'sensor.t', humidity: 'sensor.h', window: 'binary_sensor.w', climate: ['climate.a', 'climate.b'] },
    { id: 'office', name: 'Çalışma Odası', icon: 'star' },
    { id: 'bedroom', name: 'Yatak Odası', icon: 'bed', temperature: 'sensor.t', climate: ['climate.c'],
      heatingProgram: {
        dayTemp: 'input_number.bed_day', nightTemp: 'input_number.bed_night',
        dayStart: 'input_datetime.bed_day_start', nightStart: 'input_datetime.bed_night_start', active: 'binary_sensor.bed_is_day',
      } },
    { id: 'balcony', name: 'Balkon', icon: 'leaf', temperature: 'sensor.bt' },
  ],
});
if (!parsed.ok) throw new Error('bad config');
const config = parsed.config;

const e = (entityId: string, state: string, attributes: Record<string, unknown> = {}) => ({ entityId, state, attributes, lastChanged: '' });
const entities: EntityMap = {
  'sensor.t': e('sensor.t', '24.6'),
  'sensor.h': e('sensor.h', '55'),
  'sensor.bt': e('sensor.bt', '25'),
  'binary_sensor.w': e('binary_sensor.w', 'on'),
  'climate.a': e('climate.a', 'off', { temperature: 7, hvac_action: 'idle', target_temp_step: 0.5 }),
  'climate.b': e('climate.b', 'heat', { temperature: 10, hvac_action: 'idle', target_temp_step: 0.5 }),
  'climate.c': e('climate.c', 'heat', { temperature: 22, hvac_action: 'idle', target_temp_step: 0.5 }),
  'input_number.bed_day': e('input_number.bed_day', '22.0', { min: 5, max: 30, step: 0.5 }),
  'input_number.bed_night': e('input_number.bed_night', '21.0', { min: 5, max: 30, step: 0.5 }),
  'input_datetime.bed_day_start': e('input_datetime.bed_day_start', '07:00:00', { has_date: false, has_time: true }),
  'input_datetime.bed_night_start': e('input_datetime.bed_night_start', '23:00:00', { has_date: false, has_time: true }),
  'binary_sensor.bed_is_day': e('binary_sensor.bed_is_day', 'on'),
};

function renderPage() {
  return render(<ConfigContext.Provider value={config}><MemoryRouter><ClimatePage /></MemoryRouter></ConfigContext.Provider>);
}

beforeEach(() => useHome.setState({ status: 'connected', entities, call: vi.fn(async () => {}) }));
afterEach(() => vi.useRealTimers());

test('lists every room and shows the selected room valves', () => {
  renderPage();
  const list = screen.getByRole('list', { name: 'Odalar' });
  expect(within(list).getAllByRole('button')).toHaveLength(4);
  expect(screen.getByRole('radiogroup', { name: 'Kalorifer · 1 modu' })).toBeInTheDocument();
  expect(screen.getByRole('radiogroup', { name: 'Kalorifer · 2 modu' })).toBeInTheDocument();
});

test('rapid target taps send one call with the final value', () => {
  vi.useFakeTimers();
  const call = vi.fn(async () => {});
  useHome.setState({ call });
  renderPage();
  const up = screen.getByRole('button', { name: 'Kalorifer · 2 hedefini artır' });
  fireEvent.click(up); fireEvent.click(up); fireEvent.click(up);
  expect(call).not.toHaveBeenCalled();
  act(() => { vi.advanceTimersByTime(600); });
  expect(call).toHaveBeenCalledTimes(1);
  expect(call).toHaveBeenCalledWith({ domain: 'climate', service: 'set_temperature', entityId: 'climate.b', data: { temperature: 11.5 } });
});

test('mode change calls set_hvac_mode', () => {
  const call = vi.fn(async () => {});
  useHome.setState({ call });
  renderPage();
  fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Kalorifer · 1 modu' })).getByRole('radio', { name: 'Isıtma' }));
  expect(call).toHaveBeenCalledWith({ domain: 'climate', service: 'set_hvac_mode', entityId: 'climate.a', data: { hvac_mode: 'heat' } });
});

test('banner warns when a room with an open window is heating', () => {
  useHome.setState({ entities: { ...entities, 'climate.b': e('climate.b', 'heat', { temperature: 26, hvac_action: 'heating' }) } });
  renderPage();
  expect(screen.getByRole('status')).toHaveTextContent('Pencere açıkken ısıtılıyor: Salon');
});

test('rooms without valves and outdoor rooms show explanations', () => {
  renderPage();
  fireEvent.click(screen.getByRole('button', { name: /Çalışma Odası/ }));
  expect(screen.getByText('Bu odada kalorifer vanası yok. Sıcaklık ve nem takip edilir.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Balkon/ }));
  expect(screen.getByText(/Dış mekân olarak izleniyor/)).toBeInTheDocument();
});

test('the target shows the real value again if HA never reports the sent one', () => {
  vi.useFakeTimers();
  renderPage();
  fireEvent.click(screen.getByRole('button', { name: 'Kalorifer · 2 hedefini artır' }));
  act(() => { vi.advanceTimersByTime(600); });
  expect(screen.getAllByText('10,5°').length).toBeGreaterThan(0);
  act(() => { vi.advanceTimersByTime(5000); });
  expect(screen.queryByText('10,5°')).toBeNull();
});

test('a pending target is sent when the room is switched', () => {
  const call = vi.fn(async () => {});
  useHome.setState({ call });
  renderPage();
  fireEvent.click(screen.getByRole('button', { name: 'Kalorifer · 2 hedefini artır' }));
  fireEvent.click(screen.getByRole('button', { name: /Çalışma Odası/ }));
  expect(call).toHaveBeenCalledWith({ domain: 'climate', service: 'set_temperature', entityId: 'climate.b', data: { temperature: 10.5 } });
});

test('humidity comfort label shows next to the reading', () => {
  renderPage();
  expect(screen.getByTestId('comfort')).toHaveTextContent('Rahat');
});

test('24 hour trends load hourly means for plain sensors only', async () => {
  const hour = (h: number) => `2026-09-29T${String(h).padStart(2, '0')}:00:00.000Z`;
  const getStatistics = vi.fn(async () => ({
    'sensor.t': [{ start: hour(0), change: null, mean: 21 }, { start: hour(1), change: null, mean: 23.5 }, { start: hour(2), change: null, mean: 22 }],
    'sensor.h': [{ start: hour(0), change: null, mean: 50 }, { start: hour(1), change: null, mean: 58 }],
  }));
  useHome.setState({ getStatistics });
  renderPage();
  expect(getStatistics).toHaveBeenCalledWith(['sensor.t', 'sensor.h', 'sensor.bt'], expect.any(Date), 'hour', ['mean']);
  const temp = await screen.findByRole('img', { name: /Sıcaklık, Son 24 saat: en düşük 21,0° · en yüksek 23,5°/ });
  expect(temp).toBeInTheDocument();
  expect(screen.getByRole('img', { name: /Nem, Son 24 saat: en düşük %50 · en yüksek %58/ })).toBeInTheDocument();
});

test('trends fall back to a message when statistics fail', async () => {
  useHome.setState({ getStatistics: vi.fn(async () => { throw new Error('boom'); }) });
  renderPage();
  expect((await screen.findAllByText('Grafik için henüz yeterli veri yok')).length).toBe(2);
});

const openBedroom = () => fireEvent.click(screen.getByRole('button', { name: /Yatak Odası/ }));

test('rooms without a heating program keep valves and trends on one view', () => {
  renderPage();
  expect(screen.queryByRole('tablist')).toBeNull();
  expect(screen.getByRole('radiogroup', { name: 'Kalorifer · 1 modu' })).toBeInTheDocument();
});

test('valve modes offer only Kapalı and Isıtma', () => {
  renderPage();
  const modes = within(screen.getByRole('radiogroup', { name: 'Kalorifer · 1 modu' })).getAllByRole('radio');
  expect(modes.map((m) => m.textContent)).toEqual(['Kapalı', 'Isıtma']);
});

test('a valve already in auto shows that state without offering it', () => {
  useHome.setState({ entities: { ...entities, 'climate.a': e('climate.a', 'auto', { temperature: 20, hvac_action: 'idle' }) } });
  renderPage();
  expect(screen.getByText('Vananın kendi programında')).toBeInTheDocument();
  const modes = within(screen.getByRole('radiogroup', { name: 'Kalorifer · 1 modu' })).getAllByRole('radio');
  expect(modes.every((m) => m.getAttribute('aria-checked') === 'false')).toBe(true);
});

test('a room with a heating program opens on the program tab', () => {
  renderPage();
  openBedroom();
  const tabs = within(screen.getByRole('tablist')).getAllByRole('tab');
  expect(tabs.map((t) => t.textContent)).toEqual(['Program', 'Kalorifer', 'Son 24 saat']);
  expect(screen.getByRole('tab', { name: 'Program' })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByText("Şu an gündüz · 23:00'te gece programı (21,0°)")).toBeInTheDocument();
  const program = screen.getByRole('tabpanel');
  for (const v of ['22,0°', '21,0°', '07:00', '23:00']) expect(within(program).getByText(v)).toBeInTheDocument();
  expect(screen.queryByRole('radiogroup', { name: 'Kalorifer modu' })).toBeNull();
});

test('at night the status names the next day program', () => {
  useHome.setState({ entities: { ...entities, 'binary_sensor.bed_is_day': e('binary_sensor.bed_is_day', 'off') } });
  renderPage();
  openBedroom();
  expect(screen.getByText("Şu an gece · 07:00'de gündüz programı (22,0°)")).toBeInTheDocument();
});

test('program temperatures are debounced into one input_number.set_value', () => {
  vi.useFakeTimers();
  const call = vi.fn(async () => {});
  useHome.setState({ call });
  renderPage();
  openBedroom();
  const up = screen.getByRole('button', { name: 'Gündüz sıcaklığını artır' });
  fireEvent.click(up); fireEvent.click(up); fireEvent.click(up);
  fireEvent.click(screen.getByRole('button', { name: 'Gece sıcaklığını düşür' }));
  expect(call).not.toHaveBeenCalled();
  act(() => { vi.advanceTimersByTime(600); });
  expect(call).toHaveBeenCalledTimes(2);
  expect(call).toHaveBeenCalledWith({ domain: 'input_number', service: 'set_value', entityId: 'input_number.bed_day', data: { value: 23.5 } });
  expect(call).toHaveBeenCalledWith({ domain: 'input_number', service: 'set_value', entityId: 'input_number.bed_night', data: { value: 20.5 } });
});

test('start times move in 15 minute steps through input_datetime.set_datetime', () => {
  vi.useFakeTimers();
  const call = vi.fn(async () => {});
  useHome.setState({ call });
  renderPage();
  openBedroom();
  fireEvent.click(screen.getByRole('button', { name: 'Gece başlangıcını 15 dk geciktir' }));
  fireEvent.click(screen.getByRole('button', { name: 'Gündüz başlangıcını 15 dk erkene al' }));
  fireEvent.click(screen.getByRole('button', { name: 'Gündüz başlangıcını 15 dk erkene al' }));
  expect(screen.getByText('06:30')).toBeInTheDocument();
  act(() => { vi.advanceTimersByTime(600); });
  expect(call).toHaveBeenCalledWith({ domain: 'input_datetime', service: 'set_datetime', entityId: 'input_datetime.bed_night_start', data: { time: '23:15:00' } });
  expect(call).toHaveBeenCalledWith({ domain: 'input_datetime', service: 'set_datetime', entityId: 'input_datetime.bed_day_start', data: { time: '06:30:00' } });
  expect(call).not.toHaveBeenCalledWith(expect.objectContaining({ domain: 'climate' }));
});

test('the day program cannot start at or after the night program', () => {
  useHome.setState({ entities: { ...entities, 'input_datetime.bed_day_start': e('input_datetime.bed_day_start', '22:45:00') } });
  renderPage();
  openBedroom();
  expect(screen.getByRole('button', { name: 'Gündüz başlangıcını 15 dk geciktir' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Gece başlangıcını 15 dk erkene al' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Gündüz başlangıcını 15 dk erkene al' })).toBeEnabled();
});

test('missing program helpers show Bulunamadı and stay disabled', () => {
  const rest = Object.fromEntries(Object.entries(entities).filter(([id]) => !/^(input_|binary_sensor\.bed)/.test(id)));
  useHome.setState({ entities: rest });
  renderPage();
  openBedroom();
  expect(screen.getByText('Program durumu bulunamadı')).toBeInTheDocument();
  expect(within(screen.getByRole('tabpanel')).getAllByText('Bulunamadı')).toHaveLength(4);
  expect(screen.getByRole('button', { name: 'Gündüz sıcaklığını artır' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Gece başlangıcını 15 dk geciktir' })).toBeDisabled();
});

test('the valve tab keeps manual control and explains how long it lasts', () => {
  const call = vi.fn(async () => {});
  useHome.setState({ call });
  renderPage();
  openBedroom();
  fireEvent.click(screen.getByRole('tab', { name: 'Kalorifer' }));
  expect(screen.getByText('Elle verilen hedef bir sonraki program geçişine kadar geçerli.')).toBeInTheDocument();
  fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Kalorifer modu' })).getByRole('radio', { name: 'Kapalı' }));
  expect(call).toHaveBeenCalledWith({ domain: 'climate', service: 'set_hvac_mode', entityId: 'climate.c', data: { hvac_mode: 'off' } });
});

test('a pending program change is sent when the tab is switched', () => {
  const call = vi.fn(async () => {});
  useHome.setState({ call });
  renderPage();
  openBedroom();
  fireEvent.click(screen.getByRole('button', { name: 'Gece sıcaklığını artır' }));
  fireEvent.click(screen.getByRole('tab', { name: 'Son 24 saat' }));
  expect(call).toHaveBeenCalledWith({ domain: 'input_number', service: 'set_value', entityId: 'input_number.bed_night', data: { value: 21.5 } });
});
