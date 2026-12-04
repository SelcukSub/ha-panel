import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { TvSheet } from './TvSheet';
import { ConfigContext } from '../../app/bootstrap';
import { useHome } from '../../data/store';
import { parseConfig } from '../../config/load';
import type { EntityMap } from '../../data/source';

const parsed = parseConfig({
  rooms: [{ id: 'living', name: 'Salon', icon: 'sofa' }],
  media: [{ entity: 'media_player.tv', name: 'Salon TV', remote: 'remote.tv', renderer: 'media_player.dlna' }],
  radios: [{ name: 'FIP Jazz', id: 'fip' }, { name: 'Radio Paradise', id: 'paradise' }],
});
if (!parsed.ok) throw new Error('bad config');
const config = parsed.config;
const tv = config.media[0];
const e = (entityId: string, state: string, attributes: Record<string, unknown> = {}) => ({ entityId, state, attributes, lastChanged: '' });
const setEntities = (entities: EntityMap) => useHome.setState({ entities, raw: entities });

const renderSheet = (tab: 'remote' | 'radio') =>
  render(<ConfigContext.Provider value={config}><TvSheet cfg={tv} initialTab={tab} onClose={() => {}} /></ConfigContext.Provider>);

beforeEach(() => {
  useHome.setState({ status: 'connected', call: vi.fn(async () => {}) });
  setEntities({ 'media_player.tv': e('media_player.tv', 'on'), 'remote.tv': e('remote.tv', 'on'), 'media_player.dlna': e('media_player.dlna', 'idle') });
});

test('remote keys send samsung key codes', () => {
  const call = vi.fn(async () => {});
  useHome.setState({ call });
  renderSheet('remote');
  fireEvent.click(screen.getByRole('button', { name: 'Yukarı' }));
  fireEvent.click(screen.getByRole('button', { name: 'Sonraki kanal' }));
  expect(call).toHaveBeenNthCalledWith(1, { domain: 'remote', service: 'send_command', entityId: 'remote.tv', data: { command: 'KEY_UP' } });
  expect(call).toHaveBeenNthCalledWith(2, { domain: 'remote', service: 'send_command', entityId: 'remote.tv', data: { command: 'KEY_CHUP' } });
});

test('remote keys are disabled while the tv is off', () => {
  setEntities({ 'media_player.tv': e('media_player.tv', 'off'), 'remote.tv': e('remote.tv', 'off'), 'media_player.dlna': e('media_player.dlna', 'unavailable') });
  renderSheet('remote');
  expect(screen.getByRole('button', { name: 'Yukarı' })).toBeDisabled();
  expect(screen.getByText("Kumanda için önce TV'yi açın.")).toBeInTheDocument();
});

test('a station plays on the renderer right away when the tv is on', async () => {
  const call = vi.fn(async () => {});
  useHome.setState({ call });
  renderSheet('radio');
  fireEvent.click(screen.getByRole('button', { name: 'Radio Paradise' }));
  await waitFor(() => expect(call).toHaveBeenCalledWith({ domain: 'media_player', service: 'play_media', entityId: 'media_player.dlna',
    data: { media_content_id: 'media-source://radio_browser/paradise', media_content_type: 'music' } }));
  expect(call).toHaveBeenCalledTimes(1);
});

test('with the tv off a station wakes the tv, waits for the renderer, then plays', async () => {
  const call = vi.fn(async () => {});
  useHome.setState({ call });
  setEntities({ 'media_player.tv': e('media_player.tv', 'off'), 'remote.tv': e('remote.tv', 'off'), 'media_player.dlna': e('media_player.dlna', 'unavailable') });
  renderSheet('radio');
  expect(screen.getByTestId('radio-status')).toHaveTextContent('TV kapalı');
  fireEvent.click(screen.getByRole('button', { name: 'FIP Jazz' }));
  await waitFor(() => expect(call).toHaveBeenCalledWith({ domain: 'media_player', service: 'turn_on', entityId: 'media_player.tv' }));
  expect(screen.getByTestId('radio-status')).toHaveTextContent('TV açılıyor');
  expect(call).toHaveBeenCalledTimes(1);
  act(() => setEntities({ 'media_player.tv': e('media_player.tv', 'on'), 'remote.tv': e('remote.tv', 'on'), 'media_player.dlna': e('media_player.dlna', 'idle') }));
  await waitFor(() => expect(call).toHaveBeenLastCalledWith(expect.objectContaining({ service: 'play_media' })));
});

test('now playing shows with a stop button and marks the station', () => {
  const call = vi.fn(async () => {});
  useHome.setState({ call });
  setEntities({ 'media_player.tv': e('media_player.tv', 'on'), 'remote.tv': e('remote.tv', 'on'), 'media_player.dlna': e('media_player.dlna', 'playing', { media_title: 'FIP JAZZ' }) });
  renderSheet('radio');
  expect(screen.getByTestId('radio-status')).toHaveTextContent('Çalıyor: FIP JAZZ');
  expect(screen.getByRole('button', { name: 'FIP Jazz' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: 'Radio Paradise' })).toHaveAttribute('aria-pressed', 'false');
  fireEvent.click(screen.getByRole('button', { name: 'Durdur' }));
  expect(call).toHaveBeenCalledWith({ domain: 'media_player', service: 'media_stop', entityId: 'media_player.dlna' });
});
