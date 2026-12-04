import type { ServiceCall } from '../data/source';

export interface TodoItem { uid: string; summary: string; done: boolean }

/** Items from a `todo.get_items` response: open first, then done, in HA's order. */
export function todoItems(response: unknown, entityId: string): TodoItem[] {
  const raw = (response as Record<string, { items?: unknown }> | null)?.[entityId]?.items;
  if (!Array.isArray(raw)) return [];
  const items = raw
    .filter((i): i is { uid: string; summary: string; status: string } =>
      typeof i?.uid === 'string' && typeof i?.summary === 'string' && i.summary.trim() !== '')
    .map((i) => ({ uid: i.uid, summary: i.summary, done: i.status === 'completed' }));
  return [...items.filter((i) => !i.done), ...items.filter((i) => i.done)];
}

export const addItemCall = (entityId: string, text: string): ServiceCall =>
  ({ domain: 'todo', service: 'add_item', entityId, data: { item: text.trim() } });

export const setDoneCall = (entityId: string, uid: string, done: boolean): ServiceCall =>
  ({ domain: 'todo', service: 'update_item', entityId, data: { item: uid, status: done ? 'completed' : 'needs_action' } });

export const removeItemCall = (entityId: string, uid: string): ServiceCall =>
  ({ domain: 'todo', service: 'remove_item', entityId, data: { item: [uid] } });
