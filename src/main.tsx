import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { installPressFeedback } from './ui/haptics';
import { watchForUpdates } from './app/updates';
import { App } from './app/App';
import { ConfigError } from './app/ConfigError';
import { resolveHassUrl } from './app/bootstrap';
import { loadConfig } from './config/load';
import { createHaSource } from './data/ha/haSource';
import { useHome } from './data/store';
import { setLocale } from './i18n';

setLocale('en');
installPressFeedback(document);
watchForUpdates(__BUILD_ID__);

const root = createRoot(document.getElementById('root')!);

void (async () => {
  const result = await loadConfig();
  if (!result.ok) {
    root.render(<ConfigError issues={result.issues} />);
    return;
  }
  setLocale(result.config.locale, result.config.currency);
  const source = createHaSource({ hassUrl: resolveHassUrl(location, __DEV_HA_URL__), devToken: __DEV_HA_TOKEN__ });
  useHome.getState().attach(source);
  root.render(<StrictMode><App config={result.config} /></StrictMode>);
})();
