import { useEffect, useState } from 'react';
import { useConfig } from '../../app/bootstrap';
import { Header } from '../../app/Header';
import { useNow } from '../../app/useNow';
import { useHome } from '../../data/store';
import { openingStates, presence, presenceFor, batteries, collapseBatteries, timeline, sinceText, lastOpened, type TimelineItem } from '../../domain/security';
import type { LogEntry } from '../../data/source';
import { formatClock } from '../../domain/format';
import { PersonAvatar } from '../../ui/PersonAvatar';
import { Icon } from '../../ui/Icon';
import { copy } from '../../i18n';

const LOGBOOK_REFRESH_MS = 60_000;
// Batteries above this are fine for months; only the ones that need attention get their own row.
const HEALTHY_BATTERY = 80;
const LOW_BATTERY = 30;

type LogState = { status: 'loading' } | { status: 'ok'; items: TimelineItem[]; entries: LogEntry[] } | { status: 'failed' };

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export function SecurityPage() {
  const config = useConfig();
  const entities = useHome((s) => s.entities);
  const status = useHome((s) => s.status);
  const getLogbook = useHome((s) => s.getLogbook);
  const now = useNow();

  const openings = openingStates(config.openings, entities);
  const people = presence(config.persons, entities);
  const batteryList = batteries(entities, config.labels).filter((b) => !config.batteryExclude.includes(b.entityId));
  const { shown, rest } = collapseBatteries(batteryList, HEALTHY_BATTERY);
  const open = openings.filter((o) => o.state === 'open');
  const home = people.filter((p) => p.home).map((p) => p.name);

  const [log, setLog] = useState<LogState>({ status: 'loading' });
  const watched = [...config.openings.map((o) => o.entity), ...config.persons];
  const watchedKey = watched.join(',');
  useEffect(() => {
    if (status !== 'connected') return;
    let alive = true;
    const load = () =>
      getLogbook(watchedKey.split(','), startOfToday())
        .then((entries) => { if (alive) setLog({ status: 'ok', items: timeline(entries, config.openings, people), entries }); })
        .catch(() => { if (alive) setLog({ status: 'failed' }); });
    void load();
    const id = setInterval(load, LOGBOOK_REFRESH_MS);
    return () => { alive = false; clearInterval(id); };
    // people/openings are derived from config + entities; refetching on every entity event would spam HA.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, getLogbook, watchedKey]);

  const closedDetail = (entityId: string) => {
    const when = log.status === 'ok' ? lastOpened(log.entries, entityId) : null;
    return when ? copy.security.lastOpened(formatClock(new Date(when))) : copy.security.closed;
  };

  const heroTitle = `${home.length ? copy.security.someoneHome(home) : copy.security.nobodyHome}, ${copy.security.openCount(open.length)}`;
  const alert = open.length > 0 && home.length === 0;

  return (
    <>
      <Header title={copy.security.title} subtitle={copy.security.subtitle(openings.length, batteryList.length)} />
      <main className="flex min-h-0 grow flex-col gap-4 px-9 pb-7 pt-[18px]">
        <section aria-label={copy.a11y.overview}
          className={`flex items-center gap-[22px] rounded-[26px] border px-[26px] py-[22px] ${alert ? 'border-caution-line' : 'border-line bg-surface'}`}
          style={alert ? { background: 'radial-gradient(520px 200px at 0% 50%, rgba(240,184,114,0.16), transparent 70%), #1E1914' } : undefined}>
          <span className={`flex size-16 shrink-0 items-center justify-center rounded-[20px] ${alert ? 'bg-[#3D2E1C] text-caution' : 'bg-[#16201C] text-ok'}`}>
            <Icon name="shield" size={30} strokeWidth={1.7} />
          </span>
          <div className="flex grow flex-col gap-1.5">
            <h2 className="m-0 font-display text-4xl leading-none font-normal">{heroTitle}</h2>
            <p className={`m-0 text-[15px] ${alert ? 'text-[#D7BFA0]' : 'text-ink-2'}`}>{copy.security.heroDetail(open.map((o) => o.name))}</p>
          </div>
          {people.map((p) => (
            <div key={p.entityId} className="flex shrink-0 items-center gap-3 rounded-full border border-line-2 bg-surface py-2.5 pl-2.5 pr-4">
              <PersonAvatar person={p} />
              <span className="flex flex-col">
                <span className="text-[15px] font-bold">{p.name}</span>
                <span className={`text-[13px] ${p.home ? 'text-ok' : 'text-ink-3'}`}>{presenceFor(p, now)}</span>
              </span>
            </div>
          ))}
        </section>

        <div className="grid min-h-0 grow grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-4">
          <div className="flex min-h-0 flex-col gap-4">
            <section aria-label={copy.security.openings} className="flex flex-col rounded-3xl border border-line bg-surface px-[22px] py-2">
              <h2 className="mb-1.5 mt-3.5 text-[13px] font-semibold uppercase tracking-[1.4px] text-ink-3">{copy.security.openings}</h2>
              {openings.map((o) => (
                <div key={o.entityId} className="flex h-[62px] items-center gap-3.5 border-t border-[#221F1A]">
                  <span className={`size-2.5 shrink-0 rounded-full ${o.state === 'open' ? 'bg-caution' : o.state === 'closed' ? 'bg-ok' : 'bg-line-3'}`} />
                  <span className="flex grow flex-col gap-0.5">
                    <span className="text-base font-semibold">{o.name}</span>
                    <span className="text-[13px] text-ink-3">
                      {o.state === 'open' ? sinceText(o.since, now) : o.state === 'closed' ? closedDetail(o.entityId) : copy.common.offline}
                    </span>
                  </span>
                  <span className={`flex h-[30px] items-center rounded-full px-3 text-[13px] font-bold ${
                    o.state === 'open' ? 'bg-caution-bg text-[#F6D7AE]' : o.state === 'closed' ? 'bg-[#16201C] text-[#A8D5C4]' : 'bg-surface-3 text-ink-3'}`}>
                    {o.state === 'open' ? copy.security.open : o.state === 'closed' ? copy.security.closed : copy.security.unknown}
                  </span>
                </div>
              ))}
            </section>

            <section aria-label={copy.security.batteries} className="flex flex-col rounded-3xl border border-line bg-surface px-[22px] pb-3 pt-2">
              <h2 className="mb-1.5 mt-3.5 text-[13px] font-semibold uppercase tracking-[1.4px] text-ink-3">{copy.security.batteries}</h2>
              {shown.map((b) => (
                <div key={b.entityId} className="flex h-[42px] items-center gap-3.5">
                  <span className={`grow text-sm font-semibold ${b.level < LOW_BATTERY ? 'text-[#F2B8A0]' : 'text-[#DDD5C7]'}`}>{b.name}</span>
                  <span className="h-1.5 w-[120px] rounded-full bg-[#2A251E]">
                    <span className={`block h-1.5 rounded-full ${b.level < LOW_BATTERY ? 'bg-[#DB8E83]' : b.level < 80 ? 'bg-caution' : 'bg-ok'}`} style={{ width: `${b.level}%` }} />
                  </span>
                  <span className="w-16 text-right text-sm font-bold tabular-nums">{copy.time.percent(b.level)}</span>
                </div>
              ))}
              {rest && (
                <div className="flex h-[42px] items-center gap-3.5">
                  <span className="grow text-sm font-semibold text-ink-3">{copy.security.restBatteries(rest.count)}</span>
                  <span className="h-1.5 w-[120px] rounded-full bg-ok" />
                  <span className="w-16 text-right text-sm font-bold tabular-nums">{copy.security.restRange(rest.min, rest.max)}</span>
                </div>
              )}
            </section>
          </div>

          <section aria-label={copy.security.today} className="flex min-h-0 flex-col overflow-hidden rounded-3xl border border-line bg-surface px-[22px] py-2">
            <h2 className="mb-2.5 mt-3.5 text-[13px] font-semibold uppercase tracking-[1.4px] text-ink-3">{copy.security.today}</h2>
            {log.status === 'loading' && <p className="m-0 text-[15px] text-ink-3">{copy.security.logLoading}</p>}
            {log.status === 'failed' && <p className="m-0 text-[15px] text-ink-3">{copy.security.logUnavailable}</p>}
            {log.status === 'ok' && log.items.length === 0 && <p className="m-0 text-[15px] text-ink-3">{copy.security.noEvents}</p>}
            {log.status === 'ok' && (
              <ol className="m-0 flex min-h-0 list-none flex-col overflow-y-auto p-0 [scrollbar-width:none]">
                {log.items.map((item, i) => (
                  <li key={`${item.when}-${i}`} className="grid min-h-[66px] grid-cols-[56px_20px_minmax(0,1fr)] items-start">
                    <span className="pt-px text-[15px] font-bold tabular-nums">{formatClock(new Date(item.when))}</span>
                    <span className="flex h-full flex-col items-center">
                      <span className={`mt-[5px] size-2.5 rounded-full ${item.detail === copy.security.stillOpen ? 'bg-caution' : item.tone === 'person' ? 'bg-ok' : 'bg-bronze'}`} />
                      <span className="mt-1 w-px grow bg-line-2" />
                    </span>
                    <span className="flex flex-col gap-0.5 pl-1.5">
                      <span className="text-[15px] font-semibold">{item.title}</span>
                      {item.detail && <span className="text-[13px] text-ink-3">{item.detail}</span>}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
