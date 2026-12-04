import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { CamerasPage } from './CamerasPage';
import { useHome } from '../../data/store';

const renderPage = () => render(<MemoryRouter><CamerasPage /></MemoryRouter>);

test('shows a designed empty state when there are no cameras', () => {
  useHome.setState({ status: 'connected', entities: {} });
  renderPage();
  expect(screen.getByRole('heading', { name: 'Henüz kamera eklenmedi' })).toBeInTheDocument();
});

test('lists camera entities once they exist', () => {
  useHome.setState({ status: 'connected', entities: { 'camera.giris': { entityId: 'camera.giris', state: 'idle', attributes: { friendly_name: 'Giriş kapısı' }, lastChanged: '' } } });
  renderPage();
  expect(screen.getByText('Giriş kapısı')).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Henüz kamera eklenmedi' })).toBeNull();
});
