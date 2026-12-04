import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { RoomsPage } from './RoomsPage';
import { ConfigContext } from '../../app/bootstrap';
import { useHome } from '../../data/store';
import { testConfig, testEntities } from '../../test/fixtures';

test('lists every room as a card with a summary', () => {
  useHome.setState({ status: 'connected', entities: testEntities });
  render(<ConfigContext.Provider value={testConfig}><MemoryRouter><RoomsPage /></MemoryRouter></ConfigContext.Provider>);
  expect(screen.getAllByRole('article')).toHaveLength(testConfig.rooms.length);
  expect(screen.getByText('3 oda · 1 odada ışık açık')).toBeInTheDocument();
});
