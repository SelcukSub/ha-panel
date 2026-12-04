import { createContext, useContext } from 'react';
import type { PanelConfig } from '../config/schema';

export const resolveHassUrl = (loc: Location, devUrl?: string) => devUrl ?? loc.origin;

export const ConfigContext = createContext<PanelConfig | null>(null);

export function useConfig(): PanelConfig {
  const config = useContext(ConfigContext);
  if (!config) throw new Error('ConfigContext missing');
  return config;
}
