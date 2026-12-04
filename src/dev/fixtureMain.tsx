import { createRoot } from 'react-dom/client';
import '../styles.css';
import { installPressFeedback } from '../ui/haptics';
import { App } from '../app/App';
import { createFixtureSource } from '../data/fixtureSource';
import { useHome } from '../data/store';
import type { EntityMap } from '../data/source';
import { loadConfig } from '../config/load';
import { setLocale, type Locale } from '../i18n';
import rawEntities from './fixture-entities.json';
import forecast from './fixture-forecast.json';
import shopping from './fixture-shopping.json';
import statistics from './fixture-statistics.json';

installPressFeedback(document);

// The demo data was generated as if it were this moment; shift every timestamp so it reads as "now".
const SNAPSHOT_AT = Date.parse('2026-01-15T10:00:00Z');
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const offset = Date.now() - SNAPSHOT_AT;
const toNow = <T,>(value: T): T =>
  JSON.parse(JSON.stringify(value), (_key, v) => (typeof v === 'string' && ISO.test(v) ? new Date(Date.parse(v) + offset).toISOString() : v));

// Offline entry used by the demo page and Playwright: the example config + generated demo states, no network.
const entities = toNow(rawEntities) as unknown as EntityMap;
void loadConfig().then((parsed) => {
  if (!parsed.ok) throw new Error(parsed.issues.join('\n'));
  // ?lang=tr previews another language without editing the config.
  const lang = new URLSearchParams(location.search).get('lang');
  setLocale(lang === 'en' || lang === 'tr' ? (lang as Locale) : parsed.config.locale, parsed.config.currency);
  useHome.getState().attach(createFixtureSource(entities, { responses: { 'weather.get_forecasts:hourly': toNow(forecast.hourly), 'weather.get_forecasts:daily': toNow(forecast.daily), 'todo.get_items': shopping }, statistics: toNow(statistics) }));
  createRoot(document.getElementById('root')!).render(<App config={parsed.config} />);
});
