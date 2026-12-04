import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useHome } from '../../data/store';
import { useControlsEnabled } from '../../app/ConnectionBanner';
import { todoItems, addItemCall, setDoneCall, removeItemCall, type TodoItem } from '../../domain/todo';
import { Icon } from '../../ui/Icon';
import { copy } from '../../i18n';
import { inShell } from '../../ui/inShell';

type Load = { status: 'loading' } | { status: 'error' } | { status: 'ok'; items: TodoItem[] };

/** Shared HA shopping list: add, tick off, delete. Opens near the top so the on-screen keyboard never covers it. */
export function ShoppingSheet({ entityId, onClose }: { entityId: string; onClose: () => void }) {
  const enabled = useControlsEnabled();
  const call = useHome((s) => s.call);
  const withResponse = useHome((s) => s.callServiceWithResponse);
  // HA bumps the entity state (open count) on every change, from any device — reload then.
  const version = useHome((s) => s.entities[entityId]?.lastChanged);
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [text, setText] = useState('');

  const reload = useCallback(() => {
    withResponse({ domain: 'todo', service: 'get_items', entityId, data: { status: ['needs_action', 'completed'] } })
      .then((res) => setLoad({ status: 'ok', items: todoItems(res, entityId) }))
      .catch(() => setLoad({ status: 'error' }));
  }, [withResponse, entityId]);
  useEffect(reload, [reload, version]);

  const run = (c: Parameters<typeof call>[0]) => void call(c).then(reload, reload);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    run(addItemCall(entityId, text));
    setText('');
  };
  const items = load.status === 'ok' ? load.items : [];
  const open = items.filter((i) => !i.done).length;

  return inShell(
    <div className="absolute inset-0 z-[58] flex items-start justify-center bg-black/55 pt-10" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={copy.shopping.title} onClick={(e) => e.stopPropagation()}
        className="flex max-h-[calc(100%-80px)] w-[720px] flex-col gap-4 rounded-[28px] border border-line-3 bg-surface-2 p-6 shadow-[0_20px_60px_rgba(0,0,0,0.6)]">
        <div className="flex items-center gap-4">
          <Icon name="cart" size={28} className="text-bronze" />
          <div className="flex grow flex-col">
            <h2 className="m-0 text-2xl font-bold">{copy.shopping.title}</h2>
            <span className="text-sm text-ink-3">{copy.shopping.openCount(open, items.length - open)}</span>
          </div>
          <button type="button" aria-label={copy.quick.close} onClick={onClose}
            className="flex size-11 items-center justify-center rounded-xl border border-line-3 text-ink-2"><Icon name="close" size={20} strokeWidth={2} /></button>
        </div>

        <form onSubmit={submit} className="flex gap-2">
          <input aria-label={copy.shopping.newItem} placeholder={copy.shopping.placeholder} value={text} disabled={!enabled}
            onChange={(e) => setText(e.target.value)} enterKeyHint="done" autoComplete="off"
            className="h-14 min-w-0 grow rounded-2xl border border-line-3 bg-surface px-4 text-lg text-ink placeholder:text-ink-3 focus:border-bronze focus:outline-none" />
          <button type="submit" disabled={!enabled || !text.trim()}
            className="flex h-14 items-center gap-2 rounded-2xl bg-accent px-5 text-base font-bold text-accent-ink disabled:opacity-40">
            <Icon name="plus" size={20} strokeWidth={2} />{copy.shopping.add}
          </button>
        </form>

        {load.status === 'error' && <p className="m-0 text-caution">{copy.shopping.loadFailed}</p>}
        {load.status === 'ok' && items.length === 0 && <p className="m-0 py-6 text-center text-ink-3">{copy.shopping.empty}</p>}
        {items.length > 0 && (
          <ul className="m-0 flex min-h-0 list-none flex-col overflow-y-auto p-0">
            {items.map((i) => (
              <li key={i.uid} className="flex h-14 shrink-0 items-center gap-3 border-t border-[#221F1A]">
                <button type="button" role="checkbox" aria-checked={i.done} aria-label={i.summary} disabled={!enabled}
                  onClick={() => run(setDoneCall(entityId, i.uid, !i.done))}
                  className="flex h-full min-w-0 grow items-center gap-3 text-left disabled:opacity-40">
                  <span className={`flex size-7 shrink-0 items-center justify-center rounded-lg border ${i.done ? 'border-ok bg-ok text-[#10201B]' : 'border-line-3'}`}>
                    {i.done && <Icon name="check" size={18} strokeWidth={2.5} />}
                  </span>
                  <span className={`truncate text-lg ${i.done ? 'text-ink-3 line-through' : 'text-ink'}`}>{i.summary}</span>
                </button>
                <button type="button" aria-label={copy.shopping.remove(i.summary)} disabled={!enabled}
                  onClick={() => run(removeItemCall(entityId, i.uid))}
                  className="flex size-11 shrink-0 items-center justify-center rounded-xl text-ink-3 disabled:opacity-40">
                  <Icon name="trash" size={20} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
