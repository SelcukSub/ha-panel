import { render, screen, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App';
import { useHome } from '../data/store';
import { testConfig } from '../test/fixtures';

beforeEach(() => {
  localStorage.clear();
  useHome.setState({ status: 'connected', entities: {} });
});

test('sidebar collapses to an edge handle and remembers it', async () => {
  const { unmount } = render(<App config={testConfig} />);
  await userEvent.click(screen.getByRole('button', { name: 'Menüyü gizle' }));
  expect(screen.getByRole('button', { name: 'Menüyü göster' })).toBeInTheDocument();
  unmount();
  render(<App config={testConfig} />);
  expect(screen.getByRole('button', { name: 'Menüyü göster' })).toBeInTheDocument();
});

test('connection banner appears when disconnected', () => {
  render(<App config={testConfig} />);
  expect(screen.queryByRole('status')).toBeNull();
  act(() => useHome.setState({ status: 'disconnected' }));
  expect(screen.getByRole('status')).toHaveTextContent('Bağlantı koptu, yeniden bağlanıyor…');
});

test('every screen is reachable from the menu', () => {
  render(<App config={testConfig} />);
  for (const name of ['Ev', 'Odalar', 'Işıklar', 'İklim', 'Güvenlik', 'Kameralar', 'Cihazlar']) {
    expect(screen.getByRole('link', { name })).toBeInTheDocument();
  }
});

test('"Odalar" is highlighted on a room page, "Ev" is not', () => {
  window.location.hash = '#/room/living';
  render(<App config={testConfig} />);
  expect(screen.getByRole('link', { name: 'Odalar' })).toHaveAttribute('aria-current', 'page');
  expect(screen.getByRole('link', { name: 'Ev' })).not.toHaveAttribute('aria-current');
  window.location.hash = '';
});

test('a skeleton shows until the first entities arrive', () => {
  useHome.setState({ status: 'connecting', entities: {} });
  render(<App config={testConfig} />);
  expect(screen.getByTestId('page-skeleton')).toBeInTheDocument();
  expect(screen.queryByText('Bulunamadı')).toBeNull();
});
