import { create } from 'zustand';
import { useToasts } from '../ui/toasts';
import { copy } from '../i18n';
import type { ConnectionStatus, EntityMap, HomeDataSource, LogEntry, ServiceCall, StatisticsMap, StatType } from './source';

// How long a tapped toggle shows its new state without HA confirming it.
// TVs need several seconds to wake up, lights answer within a second.
const OPTIMISTIC_TTL_MS: Record<string, number> = { light: 3000, switch: 3000, automation: 3000, media_player: 15000 };
const OPTIMISTIC_SERVICES: Record<string, string> = { turn_on: 'on', turn_off: 'off' };

interface HomeState {
  /** Real HA state with not-yet-confirmed toggles applied on top. Screens read this. */
  entities: EntityMap;
  raw: EntityMap;
  optimistic: Record<string, string>;
  status: ConnectionStatus;
  error?: string;
  source?: HomeDataSource;
  attach(source: HomeDataSource): () => void;
  call(call: ServiceCall): Promise<void>;
  getLogbook(entityIds: string[], start: Date): Promise<LogEntry[]>;
  callServiceWithResponse(call: ServiceCall): Promise<unknown>;
  getStatistics(ids: string[], start: Date, period: 'hour' | 'day', types?: StatType[]): Promise<StatisticsMap>;
}

function merge(raw: EntityMap, optimistic: Record<string, string>): EntityMap {
  const ids = Object.keys(optimistic);
  if (!ids.length) return raw;
  const out = { ...raw };
  for (const id of ids) if (out[id]) out[id] = { ...out[id], state: optimistic[id] };
  return out;
}

export const useHome = create<HomeState>()((set, get) => {
  const setOptimistic = (optimistic: Record<string, string>) => set({ optimistic, entities: merge(get().raw, optimistic) });

  const drop = (ids: string[], expected: string) => {
    const next = { ...get().optimistic };
    for (const id of ids) if (next[id] === expected) delete next[id];
    setOptimistic(next);
  };

  return {
    entities: {},
    raw: {},
    optimistic: {},
    status: 'connecting',
    attach(source) {
      set({ source });
      const offStatus = source.onStatus((status, error) => set({ status, error }));
      const offEntities = source.subscribeEntities((raw) => {
        // Once HA reports the state we predicted, the prediction is no longer needed.
        const optimistic = Object.fromEntries(Object.entries(get().optimistic).filter(([id, s]) => raw[id]?.state !== s));
        set({ raw, optimistic, entities: merge(raw, optimistic) });
      });
      void source.connect().catch((err: unknown) => set({ status: 'error', error: err instanceof Error ? err.message : String(err) }));
      return () => {
        offStatus();
        offEntities();
        source.disconnect();
      };
    },
    async callServiceWithResponse(call) {
      const { source, status } = get();
      if (!source || status !== 'connected') throw new Error('not-connected');
      return source.callServiceWithResponse(call);
    },
    async getStatistics(ids, start, period, types) {
      const { source, status } = get();
      if (!source || status !== 'connected') throw new Error('not-connected');
      return source.getStatistics(ids, start, period, types);
    },
    async getLogbook(entityIds, start) {
      const { source, status } = get();
      if (!source || status !== 'connected') throw new Error('not-connected');
      return source.getLogbook(entityIds, start);
    },
    async call(call) {
      const { source, status } = get();
      if (!source || status !== 'connected') throw new Error('not-connected');
      const ttl = OPTIMISTIC_TTL_MS[call.domain];
      const predicted = ttl ? OPTIMISTIC_SERVICES[call.service] : undefined;
      const ids = Array.isArray(call.entityId) ? call.entityId : [call.entityId];
      if (predicted) {
        setOptimistic({ ...get().optimistic, ...Object.fromEntries(ids.map((id) => [id, predicted])) });
        setTimeout(() => drop(ids, predicted), ttl);
      }
      try {
        await source.callService(call);
      } catch (err) {
        if (predicted) drop(ids, predicted);
        useToasts.getState().push({ message: copy.toast.failed, tone: 'error' });
        throw err;
      }
    },
  };
});
