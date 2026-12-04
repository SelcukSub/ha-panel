import type { ReactNode } from 'react';
import { useConfig } from '../../app/bootstrap';
import { Header } from '../../app/Header';
import { useControlsEnabled } from '../../app/ConnectionBanner';
import { useHome } from '../../data/store';
import { pendingUpdates, offlineDevices, automations, notifications, lowBatteries, bridgeConnected, systemIssues, backupStatus } from '../../domain/system';
import type { NotificationItem } from '../../domain/system';
import { formatClock } from '../../domain/format';
import { Toggle } from '../../ui/Toggle';
import { copy, intlLocale } from '../../i18n';

const sectionTitle = 'mb-1.5 mt-3.5 text-[13px] font-semibold uppercase tracking-[1.4px] text-ink-3';

function Section({ title, count, fixed, children }: { title: string; count?: number; fixed?: boolean; children: ReactNode }) {
  return (
    <section aria-label={title} className={`flex flex-col rounded-3xl border border-line bg-surface px-[22px] pb-2 pt-1 ${fixed ? 'shrink-0' : 'min-h-0'}`}>
      <h2 className={`${sectionTitle} flex items-center gap-2`}>
        {title}
        {count ? <span className="rounded-full bg-caution-bg px-2 py-0.5 text-[11px] text-caution">{count}</span> : null}
      </h2>
      {children}
    </section>
  );
}

const row = 'flex min-h-[52px] items-center gap-3 border-t border-[#221F1A] py-2';
const empty = 'm-0 border-t border-[#221F1A] py-3 text-sm text-ink-3';

function whenShort(iso: string): string {
  const d = new Date(iso);
  return d.toDateString() === new Date().toDateString() ? formatClock(d) : d.toLocaleDateString(intlLocale(), { day: 'numeric', month: 'short' });
}

function whenText(iso: string | null): string {
  return iso ? copy.system.lastRun(whenShort(iso)) : copy.system.neverRun;
}

function notifyDetail(n: NotificationItem): string {
  if (n.missing) return copy.common.notFound;
  if (n.needsPresence && !n.on) return copy.system.notifyNeedsPresence;
  return n.lastTriggered ? copy.system.notifyLastSent(whenShort(n.lastTriggered)) : copy.system.notifyHint[n.kind];
}

export function SystemPage() {
  const config = useConfig();
  const entities = useHome((s) => s.entities);
  const call = useHome((s) => s.call);
  const enabled = useControlsEnabled();

  const updates = pendingUpdates(entities);
  const offline = offlineDevices(config, entities);
  const batteries = lowBatteries(config, entities);
  const bridge = bridgeConnected(config, entities);
  const notify = notifications(config, entities);
  const autos = automations(entities, notify.map((n) => n.entityId));
  const setAutomation = (entityId: string, on: boolean) =>
    void call({ domain: 'automation', service: on ? 'turn_on' : 'turn_off', entityId }).catch(() => {});
  const issues = systemIssues(config, entities);
  const backup = backupStatus(config, entities, new Date());

  return (
    <>
      <Header title={copy.system.title} subtitle={issues ? copy.system.issues(issues) : copy.system.allGood} />
      <main className="grid min-h-0 grow grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4 px-9 pb-7 pt-[18px]">
        <div className="flex min-h-0 flex-col gap-4 overflow-y-auto [scrollbar-width:none]">
          <Section title={copy.system.updates} count={updates.length}>
            {updates.length === 0 && <p className={empty}>{copy.system.noUpdates}</p>}
            {updates.map((u) => (
              <div key={u.entityId} className={row}>
                <span className="size-2.5 shrink-0 rounded-full bg-caution" />
                <span className="grow text-[15px] font-semibold">{u.name}</span>
                {u.installed && u.latest && <span className="text-sm tabular-nums text-ink-3">{copy.system.version(u.installed, u.latest)}</span>}
              </div>
            ))}
          </Section>
          <Section title={copy.system.offline} count={offline.length}>
            {offline.length === 0 && <p className={empty}>{copy.system.noOffline}</p>}
            {offline.map((d) => (
              <div key={d.entityId} className={row}>
                <span className="size-2.5 shrink-0 rounded-full bg-[#5A2E28]" />
                <span className="flex grow flex-col">
                  <span className="text-[15px] font-semibold">{d.name}</span>
                  {d.room && <span className="text-xs text-ink-3">{d.room}</span>}
                </span>
                <span className="text-sm text-[#E3A594]">{d.missing ? copy.common.notFound : copy.common.offline}</span>
              </div>
            ))}
          </Section>
          <Section title={copy.system.health} count={batteries.length + (backup && backup.state !== 'ok' ? 1 : 0) + (bridge === false ? 1 : 0)}>
            {batteries.length === 0 && <p className={empty}>{copy.system.noLowBatteries}</p>}
            {batteries.map((b) => (
              <div key={b.entityId} className={row}>
                <span className="grow text-[15px] font-semibold text-[#F2B8A0]">{b.name}</span>
                <span className="text-sm font-bold tabular-nums">{copy.time.percent(b.level)}</span>
              </div>
            ))}
            {backup && (
              <div className={row}>
                <span className={`size-2.5 shrink-0 rounded-full ${backup.state === 'ok' ? 'bg-ok' : 'bg-caution'}`} />
                <span className="grow text-[15px] font-semibold">{copy.system.backup}</span>
                <span className={`text-sm font-semibold ${backup.state === 'ok' ? 'text-ok' : 'text-caution'}`}>
                  {backup.last === null ? copy.system.backupNone
                    : (backup.state === 'ok' ? copy.system.backupOk : copy.system.backupStale)(whenShort(backup.last))}
                </span>
              </div>
            )}
            {bridge !== null && (
              <div className={row}>
                <span className={`size-2.5 shrink-0 rounded-full ${bridge ? 'bg-ok' : 'bg-alert'}`} />
                <span className="grow text-[15px] font-semibold">{copy.system.zigbee}</span>
                <span className={`text-sm font-semibold ${bridge ? 'text-ok' : 'text-alert'}`}>{bridge ? copy.system.zigbeeOk : copy.system.zigbeeDown}</span>
              </div>
            )}
          </Section>
        </div>

        <div className="flex min-h-0 flex-col gap-4">
          {notify.length > 0 && (
            <Section title={copy.system.notifications} fixed>
              {notify.map((n) => (
                <div key={n.entityId} className={row}>
                  <span className="flex min-w-0 grow flex-col">
                    <span className="truncate text-[15px] font-semibold">{copy.system.notify[n.kind]}</span>
                    <span className="text-xs text-ink-3">{notifyDetail(n)}</span>
                  </span>
                  <Toggle checked={n.on} label={copy.system.notify[n.kind]} disabled={!enabled || n.missing}
                    onChange={(next) => setAutomation(n.entityId, next)} />
                </div>
              ))}
            </Section>
          )}
          <Section title={copy.system.automations}>
            <div className="flex min-h-0 flex-col overflow-y-auto [scrollbar-width:none]">
              {autos.map((a) => (
                <div key={a.entityId} className={row}>
                  <span className="flex min-w-0 grow flex-col">
                    <span className="truncate text-[15px] font-semibold">{a.name}</span>
                    <span className="text-xs text-ink-3">{whenText(a.lastTriggered)}</span>
                  </span>
                  <Toggle checked={a.on} label={a.name} disabled={!enabled} onChange={(next) => setAutomation(a.entityId, next)} />
                </div>
              ))}
            </div>
          </Section>
        </div>
      </main>
    </>
  );
}
