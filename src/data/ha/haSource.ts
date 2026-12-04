import {
  callService,
  createConnection,
  createLongLivedTokenAuth,
  ERR_INVALID_AUTH,
  getAuth,
  subscribeEntities,
  type Auth,
  type AuthData,
  type Connection,
  type HassEntities,
} from 'home-assistant-js-websocket';
import type { ConnectionStatus, EntityMap, HomeDataSource, LogEntry, StatisticsMap } from '../source';

const TOKEN_KEY = 'ha-panel.hass-tokens';
// A half-open socket (e.g. Wi-Fi asleep overnight) never fires `close`; a periodic ping detects it.
const PING_INTERVAL_MS = 30_000;
const PING_TIMEOUT_MS = 5_000;

function clearTokens() {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage blocked: nothing to clear.
  }
}

function toEntityMap(entities: HassEntities): EntityMap {
  const out: EntityMap = {};
  for (const [id, e] of Object.entries(entities)) {
    out[id] = { entityId: id, state: e.state, attributes: e.attributes as Record<string, unknown>, lastChanged: e.last_changed, lastUpdated: e.last_updated };
  }
  return out;
}

async function authenticate(hassUrl: string, devToken?: string): Promise<Auth> {
  if (devToken) return createLongLivedTokenAuth(hassUrl, devToken);
  return getAuth({
    hassUrl,
    saveTokens: (data: AuthData | null) => {
      try {
        if (data) localStorage.setItem(TOKEN_KEY, JSON.stringify(data));
        else localStorage.removeItem(TOKEN_KEY);
      } catch {
        // Storage can be blocked; the user then logs in again next time.
      }
    },
    loadTokens: async () => {
      try {
        const raw = localStorage.getItem(TOKEN_KEY);
        return raw ? (JSON.parse(raw) as AuthData) : null;
      } catch {
        return null;
      }
    },
  });
}

export function createHaSource(opts: { hassUrl: string; devToken?: string }): HomeDataSource {
  let conn: Connection | undefined;
  let unsubscribe: (() => void) | undefined;
  const entityListeners = new Set<(e: EntityMap) => void>();
  const statusListeners = new Set<(s: ConnectionStatus, error?: string) => void>();
  let status: ConnectionStatus = 'connecting';
  let latest: EntityMap | undefined;
  let heartbeat: ReturnType<typeof setInterval> | undefined;

  const checkAlive = () => {
    if (!conn) return;
    const current = conn;
    let answered = false;
    void current.ping().then(() => { answered = true; }, () => {});
    setTimeout(() => { if (!answered) current.reconnect(true); }, PING_TIMEOUT_MS);
  };
  const onVisible = () => { if (document.visibilityState === 'visible') checkAlive(); };

  const setStatus = (s: ConnectionStatus, error?: string) => {
    status = s;
    statusListeners.forEach((l) => l(s, error));
  };

  return {
    async connect() {
      try {
        const auth = await authenticate(opts.hassUrl, opts.devToken);
        // Drop the ?auth_callback=1 query HA's login redirect leaves behind.
        if (location.search.includes('auth_callback=1')) history.replaceState(null, '', location.pathname + location.hash);
        conn = await createConnection({ auth, setupRetry: -1 });
        conn.addEventListener('ready', () => { if (latest) setStatus('connected'); });
        conn.addEventListener('disconnected', () => setStatus('disconnected'));
        conn.addEventListener('reconnect-error', () => {
          // The library stops retrying after an auth failure; start over with a fresh login.
          setStatus('error', 'reconnect-error');
          if (!opts.devToken) {
            clearTokens();
            location.reload();
          }
        });
        unsubscribe = subscribeEntities(conn, (entities) => {
          const first = !latest;
          latest = toEntityMap(entities);
          entityListeners.forEach((l) => l(latest!));
          // Controls unlock only once real state is on screen, never on an empty map.
          if (first) setStatus('connected');
        });
        heartbeat = setInterval(checkAlive, PING_INTERVAL_MS);
        document.addEventListener('visibilitychange', onVisible);
      } catch (err) {
        setStatus('error', err instanceof Error ? err.message : String(err));
        if (err === ERR_INVALID_AUTH && !opts.devToken) {
          // Stored tokens were revoked: forget them so getAuth sends the tablet back to the login page.
          clearTokens();
          await authenticate(opts.hassUrl);
        }
        throw err;
      }
    },
    subscribeEntities(cb) {
      entityListeners.add(cb);
      if (latest) cb(latest);
      return () => entityListeners.delete(cb);
    },
    onStatus(cb) {
      statusListeners.add(cb);
      cb(status);
      return () => statusListeners.delete(cb);
    },
    async callService(call) {
      if (!conn) throw new Error('not-connected');
      await callService(conn, call.domain, call.service, call.data ?? {}, { entity_id: call.entityId });
    },
    async getLogbook(entityIds, start) {
      if (!conn) throw new Error('not-connected');
      const raw = await conn.sendMessagePromise<{ entity_id: string; state: string; when: number }[]>({
        type: 'logbook/get_events',
        start_time: start.toISOString(),
        entity_ids: entityIds,
      });
      return raw
        .filter((e) => e.entity_id && e.state !== undefined)
        .map((e): LogEntry => ({ entityId: e.entity_id, state: e.state, when: new Date(e.when * 1000).toISOString() }));
    },
    async callServiceWithResponse(call) {
      if (!conn) throw new Error('not-connected');
      const res = await conn.sendMessagePromise<{ response: unknown }>({
        type: 'call_service',
        domain: call.domain,
        service: call.service,
        service_data: call.data ?? {},
        target: { entity_id: call.entityId },
        return_response: true,
      });
      return res.response;
    },
    async getStatistics(statisticIds, start, period, types = ['change']) {
      if (!conn) throw new Error('not-connected');
      const raw = await conn.sendMessagePromise<Record<string, { start: number; change?: number | null; mean?: number | null }[]>>({
        type: 'recorder/statistics_during_period',
        start_time: start.toISOString(),
        statistic_ids: statisticIds,
        period,
        types,
      });
      const num = (v: unknown) => (typeof v === 'number' ? v : null);
      const out: StatisticsMap = {};
      for (const [id, points] of Object.entries(raw)) {
        out[id] = points.map((p) => ({
          start: new Date(p.start).toISOString(),
          change: num(p.change),
          ...(types.includes('mean') ? { mean: num(p.mean) } : {}),
        }));
      }
      return out;
    },
    disconnect() {
      clearInterval(heartbeat);
      document.removeEventListener('visibilitychange', onVisible);
      unsubscribe?.();
      conn?.close();
    },
  };
}
