import { todoItems, addItemCall, setDoneCall, removeItemCall } from './todo';

const response = {
  'todo.shopping_list': {
    items: [
      { uid: 'a', summary: 'Süt', status: 'completed' },
      { uid: 'b', summary: 'Ekmek', status: 'needs_action' },
      { uid: 'c', summary: '  ', status: 'needs_action' },
    ],
  },
};

test('open items come first, done items after, blanks dropped', () => {
  expect(todoItems(response, 'todo.shopping_list')).toEqual([
    { uid: 'b', summary: 'Ekmek', done: false },
    { uid: 'a', summary: 'Süt', done: true },
  ]);
});

test('an unexpected response is an empty list', () => {
  expect(todoItems(null, 'todo.shopping_list')).toEqual([]);
  expect(todoItems({ 'todo.shopping_list': { items: 'x' } }, 'todo.shopping_list')).toEqual([]);
});

test('service calls', () => {
  expect(addItemCall('todo.l', '  Elma ')).toEqual({ domain: 'todo', service: 'add_item', entityId: 'todo.l', data: { item: 'Elma' } });
  expect(setDoneCall('todo.l', 'a', true)).toEqual({ domain: 'todo', service: 'update_item', entityId: 'todo.l', data: { item: 'a', status: 'completed' } });
  expect(setDoneCall('todo.l', 'a', false).data).toEqual({ item: 'a', status: 'needs_action' });
  expect(removeItemCall('todo.l', 'a')).toEqual({ domain: 'todo', service: 'remove_item', entityId: 'todo.l', data: { item: ['a'] } });
});
