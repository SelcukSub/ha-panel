import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { LightsPage, distribute } from './LightsPage';
import { ConfigContext } from '../../app/bootstrap';
import { useHome } from '../../data/store';
import { testConfig, testEntities } from '../../test/fixtures';

test('distribute balances columns by height', () => {
  // greedy by shortest column: 7→c0, 3→c1, 5→c2, 2→c1(5), 4→c1(9, first of the 5/5 tie), 2→c2(7)
  expect(distribute([7, 3, 5, 2, 4, 2], 3)).toEqual([[0], [1, 3, 4], [2, 5]]);
});

test('summary and global off', async () => {
  const call = vi.fn(async () => {});
  useHome.setState({ status: 'connected', entities: testEntities, call });
  render(<ConfigContext.Provider value={testConfig}><MemoryRouter><LightsPage /></MemoryRouter></ConfigContext.Provider>);
  expect(screen.getByText('2 ışık açık · 1 odada · 2 lamba çevrimdışı')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Tüm ışıkları kapat' }));
  expect(call).toHaveBeenCalledWith({ domain: 'light', service: 'turn_off', entityId: ['light.tv_l', 'light.tv_r', 'light.k_led'] });
});
