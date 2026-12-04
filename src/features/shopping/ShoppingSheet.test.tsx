import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { ShoppingSheet } from './ShoppingSheet';
import { useHome } from '../../data/store';
import { testEntities } from '../../test/fixtures';

const LIST = 'todo.shopping_list';
const items = { [LIST]: { items: [{ uid: 'b', summary: 'Ekmek', status: 'needs_action' }, { uid: 'a', summary: 'Süt', status: 'completed' }] } };

function setup() {
  const call = vi.fn(async () => {});
  const withResponse = vi.fn(async () => items);
  useHome.setState({ status: 'connected', entities: testEntities, call, callServiceWithResponse: withResponse });
  render(<ShoppingSheet entityId={LIST} onClose={() => {}} />);
  return { call, withResponse };
}

test('lists open items before done ones', async () => {
  setup();
  const list = await screen.findByRole('list');
  expect(within(list).getAllByRole('listitem').map((li) => li.textContent)).toEqual([expect.stringContaining('Ekmek'), expect.stringContaining('Süt')]);
});

test('adding, ticking and deleting call the todo services', async () => {
  const { call } = setup();
  await screen.findByText('Ekmek');
  await userEvent.type(screen.getByRole('textbox', { name: 'Yeni ürün' }), 'Elma{Enter}');
  expect(call).toHaveBeenCalledWith({ domain: 'todo', service: 'add_item', entityId: LIST, data: { item: 'Elma' } });
  expect(screen.getByRole('textbox', { name: 'Yeni ürün' })).toHaveValue('');

  await userEvent.click(screen.getByRole('checkbox', { name: 'Ekmek' }));
  expect(call).toHaveBeenCalledWith({ domain: 'todo', service: 'update_item', entityId: LIST, data: { item: 'b', status: 'completed' } });

  await userEvent.click(screen.getByRole('button', { name: 'Süt sil' }));
  expect(call).toHaveBeenCalledWith({ domain: 'todo', service: 'remove_item', entityId: LIST, data: { item: ['a'] } });
});

test('an empty entry is not added', async () => {
  const { call } = setup();
  await screen.findByText('Ekmek');
  await userEvent.type(screen.getByRole('textbox', { name: 'Yeni ürün' }), '   {Enter}');
  expect(call).not.toHaveBeenCalled();
});
