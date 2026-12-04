# ha-panel

[![CI](https://github.com/SelcukSub/ha-panel/actions/workflows/ci.yml/badge.svg)](https://github.com/SelcukSub/ha-panel/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**[Try the live demo](https://selcuksub.github.io/ha-panel/)**: the full panel with a sample home, right in your browser, no Home Assistant needed. Best at 1280×800 or larger.

A touch-first [Home Assistant](https://www.home-assistant.io/) dashboard for a wall-mounted tablet.
It is a standalone React app that Home Assistant serves from its `www` folder, so it needs no
custom integration, add-on or Lovelace card. It runs well in a kiosk browser such as Fully Kiosk.

![Home screen with room cards, status chips and routines](docs/screenshots/home.png)

The UI ships in English and Turkish. Everything specific to your home lives in one JSON file.

| Climate | Energy |
| --- | --- |
| ![Climate page with a day/night heating schedule](docs/screenshots/climate.png) | ![Energy page with daily usage and smart plugs](docs/screenshots/energy.png) |
| **Devices** | **Security** |
| ![Robot vacuum, TV and smart plugs](docs/screenshots/devices.png) | ![Doors, windows, people and batteries](docs/screenshots/security.png) |
| **Weather** | **Screensaver** |
| ![Current weather and a 7-day forecast](docs/screenshots/weather.png) | ![Idle screen with a big clock and room climate](docs/screenshots/screensaver.png) |

All screenshots use the built-in demo home, the same one as the [live demo](https://selcuksub.github.io/ha-panel/).

## Features

- **Home**: greeting, weather, room cards, status chips (doors, batteries, people), quick routines
- **Rooms and lights**: per-room lights and groups, long-press quick controls, brightness and colour
- **Climate**: thermostats and radiator valves, 24-hour temperature and humidity trends, a day/night heating schedule
- **Security**: doors and windows with open/closed history, an "I'm leaving" away mode with undo, cameras
- **Energy**: daily consumption, cost estimate, hourly view and live power of smart plugs, plug off-timers
- **Devices**: robot vacuum with room cleaning, TV remote and radio favourites, shared shopping list
- **System**: Home Assistant updates, offline devices, low batteries, backup status, notification toggles
- **Screensaver**: big clock, forecast and room climate when the panel is idle

Built for a 1280×800 landscape tablet: every touch target is at least 44 px, and the end-to-end
tests check that nothing is cut off at that size.

## How it works

- Connects over the Home Assistant WebSocket API with
  [home-assistant-js-websocket](https://github.com/home-assistant/home-assistant-js-websocket)
  and the normal Home Assistant login (OAuth). No long-lived token is stored in the build.
- Everything specific to your home lives in `public/panel.config.json`,
  validated with [zod](https://zod.dev) at startup (`src/config/schema.ts`). A typo in the config or a
  missing field shows a clear error instead of a blank screen.
- State in [zustand](https://zustand.docs.pmnd.rs/), UI in React 19 + Tailwind CSS 4, built with Vite.

## Quick start

Requires Node.js 22 or newer.

```sh
npm ci
npm run dev
```

Open http://localhost:5173/fixture.html to see the panel with the demo home, no Home Assistant needed.
Add `?lang=tr` to preview the Turkish UI.

To develop against your own Home Assistant, copy `.env.example` to `.env`, set `HA_URL` and a
long-lived access token in `HA_TOKEN`, then open http://localhost:5173/. The token is only used by
the local dev server and is never put into a production build.

## Install on Home Assistant

1. Edit `public/panel.config.json` with your own entity ids: rooms, lights, sensors, plugs, routines.
   The example file shows every option.
2. `npm run build`
3. Copy the contents of `dist/` to `<config>/www/ha-panel/` on your Home Assistant host.
4. Open `http://<your-ha-host>:8123/local/ha-panel/index.html` and log in.
   On a tablet, set this URL as the start page of your kiosk browser.

## Language and currency

Set them at the top of `public/panel.config.json`:

```json
{
  "locale": "en",
  "currency": "€",
  "energyPrice": 0.32
}
```

`locale` is `en` (default) or `tr`. It also sets number and date formats (21.5° and 55% in English,
21,5° and %55 in Turkish). `currency` is optional; it defaults to € for English and ₺ for Turkish.

## Tests

```sh
npm test        # unit and component tests (Vitest + Testing Library)
npm run e2e     # end-to-end tests on the demo page (Playwright), also writes screenshots to e2e/screenshots
npm run lint
```

## Contributing

Issues and pull requests are welcome. Good first areas:

- A new language: copy `src/i18n/en.ts` and translate it, then register the locale in `src/i18n/locale.ts`
  (the `Locale` type and `intlLocale()`), `src/i18n/index.ts` (`setLocale`) and the `locale` enum in `src/config/schema.ts`
- More device types in the config schema
- Making the example config easier to adapt

Please run `npm test` and `npm run lint` before opening a pull request.

## License

[MIT](LICENSE)
