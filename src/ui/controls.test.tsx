import { render, screen, fireEvent, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { Segmented } from './Segmented';

test('Segmented is a radiogroup that reports the picked value', async () => {
  const onChange = vi.fn();
  render(<Segmented label="Mod" value="off" options={[{ value: 'off', label: 'Kapalı' }, { value: 'heat', label: 'Isıtma' }]} onChange={onChange} />);
  expect(screen.getByRole('radiogroup', { name: 'Mod' })).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: 'Kapalı' })).toHaveAttribute('aria-checked', 'true');
  await userEvent.click(screen.getByRole('radio', { name: 'Isıtma' }));
  expect(onChange).toHaveBeenCalledWith('heat');
});

test('Segmented does not re-send the current value', async () => {
  const onChange = vi.fn();
  render(<Segmented label="Mod" value="off" options={[{ value: 'off', label: 'Kapalı' }]} onChange={onChange} />);
  await userEvent.click(screen.getByRole('radio', { name: 'Kapalı' }));
  expect(onChange).not.toHaveBeenCalled();
});

test('Segmented shows the tapped option at once and falls back if HA never confirms', () => {
  vi.useFakeTimers();
  render(<Segmented label="Mod" value="off" options={[{ value: 'off', label: 'Kapalı' }, { value: 'heat', label: 'Isıtma' }]} onChange={() => {}} />);
  fireEvent.click(screen.getByRole('radio', { name: 'Isıtma' }));
  expect(screen.getByRole('radio', { name: 'Isıtma' })).toHaveAttribute('aria-checked', 'true');
  act(() => { vi.advanceTimersByTime(4000); });
  expect(screen.getByRole('radio', { name: 'Kapalı' })).toHaveAttribute('aria-checked', 'true');
  vi.useRealTimers();
});
