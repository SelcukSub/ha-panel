import type { ConnectionStatus, EntityMap, EntityState, HomeDataSource, LogEntry, ServiceCall, StatisticsMap } from './source';

/**
 * In-memory data source for tests and offline development. Applies on/off service calls to its entities
 * unless `autoApply` is false (simulates a device that has not confirmed yet).
 */
export function createFixtureSource(initial: EntityMap, { autoApply = true, logbook = [], responses = {}, statistics = {} }: {
    autoApply?: boolean;
    logbook?: LogEntry[];
    responses?: Record<string, unknown>;
    statistics?: StatisticsMap;
  } = {}) {
  let entities: EntityMap = structuredClone(initial);
  let status: ConnectionStatus = 'connecting';
  const entityListeners = new Set<(e: EntityMap) => void>();
  const statusListeners = new Set<(s: ConnectionStatus, error?: string) => void>();
  const calls: ServiceCall[] = [];

  const emitEntities = () => entityListeners.forEach((l) => l(entities));
  const setStatus = (s: ConnectionStatus) => {
    status = s;
    statusListeners.forEach((l) => l(s));
  };
  const setEntity = (e: EntityState) => {
    entities = { ...entities, [e.entityId]: e };
    emitEntities();
  };

  const source: HomeDataSource & { calls: ServiceCall[]; setStatus: typeof setStatus; setEntity: typeof setEntity } = {
    calls,
    setStatus,
    setEntity,
    async connect() {
      setStatus('connected');
      emitEntities();
    },
    subscribeEntities(cb) {
      entityListeners.add(cb);
      if (status === 'connected') cb(entities);
      return () => entityListeners.delete(cb);
    },
    onStatus(cb) {
      statusListeners.add(cb);
      cb(status);
      return () => statusListeners.delete(cb);
    },
    async callService(call) {
      calls.push(call);
      const ids = Array.isArray(call.entityId) ? call.entityId : [call.entityId];
      const next = call.service === 'turn_on' ? 'on' : call.service === 'turn_off' ? 'off' : undefined;
      if (!next || !autoApply) return;
      for (const id of ids) {
        const cur = entities[id];
        if (!cur || cur.state === 'unavailable') continue;
        const pct = call.data?.brightness_pct;
        const brightness = typeof pct === 'number' ? Math.round((pct / 100) * 255) : cur.attributes.brightness;
        setEntity({ ...cur, state: next, attributes: { ...cur.attributes, brightness } });
      }
    },
    async callServiceWithResponse(call) {
      calls.push(call);
      const key = `${call.domain}.${call.service}`;
      const type = call.data?.type;
      return (typeof type === 'string' ? responses[`${key}:${type}`] : undefined) ?? responses[key] ?? null;
    },
    async getStatistics(ids) {
      return Object.fromEntries(ids.filter((id) => statistics[id]).map((id) => [id, statistics[id]]));
    },
    async getLogbook(entityIds) {
      return logbook.filter((e) => entityIds.includes(e.entityId));
    },
    disconnect() {
      setStatus('disconnected');
    },
  };
  return source;
}
