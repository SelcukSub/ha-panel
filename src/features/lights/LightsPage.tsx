import { useConfig } from '../../app/bootstrap';
import { Header } from '../../app/Header';
import { useControlsEnabled } from '../../app/ConnectionBanner';
import { useHome } from '../../data/store';
import { roomSummary } from '../../domain/rooms';
import { lampCalls } from '../../domain/actions';
import type { LampState } from '../../domain/entities';
import { Card } from '../../ui/Card';
import { Toggle } from '../../ui/Toggle';
import { Icon } from '../../ui/Icon';
import { copy } from '../../i18n';

/** Greedy: place each item (in order) into the currently shortest column. Returns index lists, each sorted. */
export function distribute(heights: number[], columns: number): number[][] {
  const cols = Array.from({ length: columns }, () => ({ h: 0, items: [] as number[] }));
  heights.forEach((h, i) => {
    const shortest = cols.reduce((a, b) => (b.h < a.h ? b : a));
    shortest.items.push(i);
    shortest.h += h;
  });
  return cols.map((c) => c.items.sort((a, b) => a - b));
}

function lampStatus(l: LampState): string {
  if (!l.exists) return copy.common.notFound;
  if (!l.available) return copy.common.offline;
  const state = l.on ? copy.common.on : copy.common.off;
  return l.dimmable ? state : `${state} · ${copy.room.relay}`;
}

export function LightsPage() {
  const config = useConfig();
  const entities = useHome((s) => s.entities);
  const call = useHome((s) => s.call);
  const enabled = useControlsEnabled();

  const summaries = config.rooms.map((r) => roomSummary(r, entities, config.hidden, config.labels)).filter((s) => s.lamps.length > 0);
  const onTotal = summaries.reduce((n, s) => n + s.lightsOn, 0);
  const litRooms = summaries.filter((s) => s.lit).length;
  const offline = summaries.reduce((n, s) => n + s.offline, 0);
  const columns = distribute(summaries.map((s) => s.lamps.length + 1), 3);
  const fire = (on: boolean, lamps: LampState[]) => lampCalls(lamps, on).forEach((c) => void call(c).catch(() => {}));

  return (
    <>
      <Header title={copy.nav.lights} subtitle={copy.lights.summary(onTotal, litRooms, offline)}
        right={
          <button type="button" disabled={!enabled} onClick={() => fire(false, summaries.flatMap((s) => s.lamps))}
            className="flex h-[52px] items-center gap-2.5 rounded-2xl border border-line-3 bg-surface-3 px-5 text-[15px] font-bold disabled:opacity-40">
            <Icon name="power" size={20} strokeWidth={2} className="text-bronze" />
            {copy.lights.allOff}
          </button>
        } />
      <main className="grid min-h-0 grow grid-cols-3 items-start gap-4 px-9 pb-7 pt-[18px]">
        {columns.map((indexes, ci) => (
          <div key={ci} className="flex flex-col gap-4">
            {indexes.map((i) => {
              const s = summaries[i];
              const count = s.lit ? copy.lights.roomOn(s.lightsOn, s.lamps.length) : copy.lights.allRoomOff;
              return (
                <Card key={s.room.id} as="section" lit={s.lit} aria-label={s.room.name} className="flex flex-col px-[18px] pb-2 pt-1.5">
                  <div className="flex h-14 items-center justify-between">
                    <span className="flex flex-col">
                      <span className="text-[17px] font-bold">{s.room.name}</span>
                      <span className={`text-xs ${s.lit ? 'text-[#E6CFA8]' : 'text-ink-3'}`}>
                        {count}{s.offline ? copy.lights.offlineCount(s.offline) : ''}
                      </span>
                    </span>
                    <button type="button" disabled={!enabled} onClick={() => fire(!s.lit, s.lamps)}
                      className="h-11 rounded-xl border border-line-3 bg-surface-3 px-3.5 text-[13px] font-bold disabled:opacity-40">
                      {s.lit ? copy.lights.turnOff : copy.lights.turnOn}
                    </button>
                  </div>
                  {s.lamps.map((l) => (
                    <div key={l.entityId} className="flex h-[52px] items-center gap-3 border-t border-[#221F1A]">
                      <span className="size-2.5 shrink-0 rounded-full"
                        style={{
                          background: !l.available ? '#5A2E28' : l.on ? '#F0C890' : '#3A352D',
                          boxShadow: l.on ? '0 0 12px rgba(240,200,144,.8)' : 'none',
                        }} />
                      <span className="flex min-w-0 grow flex-col">
                        <span className={`text-[15px] font-semibold ${l.available ? '' : 'text-[#8C8477]'}`}>{l.name}</span>
                        <span className={`text-xs ${l.available ? 'text-ink-3' : 'text-[#E3A594]'}`}>{lampStatus(l)}</span>
                      </span>
                      {l.available && (
                        <Toggle checked={l.on} label={`${s.room.name} ${l.name}`} disabled={!enabled} onChange={(next) => fire(next, [l])} />
                      )}
                    </div>
                  ))}
                </Card>
              );
            })}
          </div>
        ))}
      </main>
    </>
  );
}
