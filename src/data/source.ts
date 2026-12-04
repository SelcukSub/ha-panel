export interface EntityState {
  entityId: string;
  state: string;
  attributes: Record<string, unknown>;
  lastChanged: string;
  /** Last time HA heard from the entity, even without a value change; used for staleness. */
  lastUpdated?: string;
}

export type EntityMap = Record<string, EntityState>;

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'error';

export interface ServiceCall {
  domain: string;
  service: string;
  data?: Record<string, unknown>;
  entityId: string | string[];
}

export interface StatPoint {
  start: string;
  change: number | null;
  /** Only present when requested with the 'mean' type (sensor trends). */
  mean?: number | null;
}

export type StatType = 'change' | 'mean';

export type StatisticsMap = Record<string, StatPoint[]>;

export interface LogEntry {
  entityId: string;
  state: string;
  when: string;
}

/** Everything the UI needs from a smart-home backend. Home Assistant is the only implementation today. */
export interface HomeDataSource {
  connect(): Promise<void>;
  subscribeEntities(cb: (entities: EntityMap) => void): () => void;
  onStatus(cb: (status: ConnectionStatus, error?: string) => void): () => void;
  callService(call: ServiceCall): Promise<void>;
  getLogbook(entityIds: string[], start: Date): Promise<LogEntry[]>;
  callServiceWithResponse(call: ServiceCall): Promise<unknown>;
  getStatistics(statisticIds: string[], start: Date, period: 'hour' | 'day', types?: StatType[]): Promise<StatisticsMap>;
  disconnect(): void;
}
