import { useEffect, useState } from 'react';
import { useHome } from '../data/store';

const REFRESH_MS = 30 * 60_000;

/** Raw `weather.get_forecasts` response, refreshed every 30 minutes while connected. */
export function useForecast(weather: string | undefined, type: 'hourly' | 'daily'): unknown {
  const callWithResponse = useHome((s) => s.callServiceWithResponse);
  const status = useHome((s) => s.status);
  const [response, setResponse] = useState<unknown>(null);
  useEffect(() => {
    if (!weather || status !== 'connected') return;
    let alive = true;
    const load = () =>
      callWithResponse({ domain: 'weather', service: 'get_forecasts', entityId: weather, data: { type } })
        .then((res) => { if (alive) setResponse(res); })
        .catch(() => {});
    void load();
    const id = setInterval(load, REFRESH_MS);
    return () => { alive = false; clearInterval(id); };
  }, [weather, type, status, callWithResponse]);
  return response;
}
