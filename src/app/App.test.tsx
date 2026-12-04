import { render, screen } from '@testing-library/react';
import { App } from './App';
import { testConfig } from '../test/fixtures';

test('renders the app shell', () => {
  render(<App config={testConfig} />);
  expect(screen.getByTestId('app-shell')).toBeInTheDocument();
});
