import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { Toggle } from './Toggle';
import { Slider } from './Slider';
import { installPressFeedback } from './haptics';

test('Toggle is an accessible switch and reports the next value', async () => {
  const onChange = vi.fn();
  render(<Toggle checked={false} onChange={onChange} label="Salon ışıkları" />);
  const sw = screen.getByRole('switch', { name: 'Salon ışıkları' });
  expect(sw).toHaveAttribute('aria-checked', 'false');
  await userEvent.click(sw);
  expect(onChange).toHaveBeenCalledWith(true);
});

test('disabled Toggle does not fire', async () => {
  const onChange = vi.fn();
  render(<Toggle checked onChange={onChange} label="x" disabled />);
  await userEvent.click(screen.getByRole('switch'));
  expect(onChange).not.toHaveBeenCalled();
});

test('Slider reports live values and commit', () => {
  const onChange = vi.fn();
  const onCommit = vi.fn();
  render(<Slider label="Parlaklık" value={50} min={1} max={100} onChange={onChange} onCommit={onCommit} />);
  const input = screen.getByRole('slider', { name: 'Parlaklık' });
  fireEvent.change(input, { target: { value: '80' } });
  expect(onChange).toHaveBeenCalledWith(80);
  fireEvent.pointerUp(input);
  expect(onCommit).toHaveBeenCalledWith(80);
});

test('any enabled button or link vibrates on touch, disabled ones do not', () => {
  const vibrate = vi.fn();
  Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
  const off = installPressFeedback(document);
  render(<><button type="button">a</button><button type="button" disabled>b</button><a href="#x"><span>c</span></a></>);
  fireEvent.pointerDown(screen.getByText('a'));
  fireEvent.pointerDown(screen.getByText('b'));
  fireEvent.pointerDown(screen.getByText('c'));
  expect(vibrate).toHaveBeenCalledTimes(2);
  off();
});
