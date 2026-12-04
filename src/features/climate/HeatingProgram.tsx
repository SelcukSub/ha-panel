import type { HeatingProgramConfig } from '../../config/schema';
import { useHome } from '../../data/store';
import { useControlsEnabled } from '../../app/ConnectionBanner';
import {
  heatingProgramState, nextTransition, formatMinutes, serviceTime, stepTime, timeBounds,
  type ProgramTemp, type ProgramTime,
} from '../../domain/heatingProgram';
import { formatTemp } from '../../domain/format';
import { Stepper } from '../../ui/Stepper';
import { Icon } from '../../ui/Icon';
import { copy } from '../../i18n';
import { useDebouncedSetter } from './useDebouncedSetter';

/** Caption under a value: what it is, or why it can't be set. */
function caption(field: { exists: boolean; available: boolean }, what: string): string {
  if (!field.exists) return copy.common.notFound;
  if (!field.available) return copy.common.offline;
  return what;
}

function useTemp(field: ProgramTemp) {
  return useDebouncedSetter(field.value, (value) => ({ domain: 'input_number', service: 'set_value', entityId: field.entityId, data: { value } }));
}

function useTime(field: ProgramTime) {
  return useDebouncedSetter(field.minutes, (m) => ({ domain: 'input_datetime', service: 'set_datetime', entityId: field.entityId, data: { time: serviceTime(m) } }));
}

/**
 * Day/night temperatures and start times. The panel only writes these helpers;
 * an HA automation applies them to the valves (on change and at each switch).
 */
export function HeatingProgram({ config }: { config: HeatingProgramConfig }) {
  const entities = useHome((s) => s.entities);
  const enabled = useControlsEnabled();
  const state = heatingProgramState(entities, config);
  const dayTemp = useTemp(state.dayTemp);
  const nightTemp = useTemp(state.nightTemp);
  const dayStart = useTime(state.dayStart);
  const nightStart = useTime(state.nightStart);

  const { active } = state;
  const next = nextTransition(active.isDay, { dayTemp: dayTemp.shown, nightTemp: nightTemp.shown, dayStart: dayStart.shown, nightStart: nightStart.shown });
  const status = !active.exists ? copy.climate.program.stateMissing(copy.common.notFound)
    : !active.available || active.isDay === null ? copy.climate.program.stateMissing(copy.common.offline)
    : next && next.at !== null && next.temp !== null
      ? `${copy.climate.program.now(active.isDay)} · ${copy.climate.program.next(next.toDay, formatMinutes(next.at), formatTemp(next.temp))}`
      : copy.climate.program.now(active.isDay);

  const rows = [
    { period: copy.climate.program.day, icon: 'sunrise' as const, field: state.dayTemp, temp: dayTemp, start: dayStart, startField: state.dayStart,
      bounds: timeBounds('day', dayStart.shown, nightStart.shown) },
    { period: copy.climate.program.night, icon: 'moon' as const, field: state.nightTemp, temp: nightTemp, start: nightStart, startField: state.nightStart,
      bounds: timeBounds('night', dayStart.shown, nightStart.shown) },
  ];

  return (
    <div className="flex flex-col gap-3">
      <span className={`text-sm font-semibold ${active.isDay === null ? 'text-[#E3A594]' : 'text-ink-2'}`}>{status}</span>
      {rows.map((r) => {
        const temp = r.temp.shown;
        const nudgeTemp = (delta: number) => {
          const base = temp ?? r.field.min;
          r.temp.set(Math.min(r.field.max, Math.max(r.field.min, Math.round((base + delta) / r.field.step) * r.field.step)));
        };
        const start = r.start.shown;
        const tempOff = !enabled || !r.field.available || temp === null;
        const startOff = !enabled || !r.startField.available || start === null;
        const step = (dir: 1 | -1) => (start === null ? null : stepTime(start, dir, r.bounds.min, r.bounds.max));
        const moveStart = (dir: 1 | -1) => {
          const next = step(dir);
          if (next !== null) r.start.set(next);
        };
        return (
          <div key={r.period} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3">
            <span className="flex min-w-0 items-center gap-2.5 text-base font-bold">
              <Icon name={r.icon} className={r.icon === 'sunrise' ? 'shrink-0 text-bronze' : 'shrink-0 text-ink-3'} />
              {r.period}
            </span>
            <Stepper value={formatTemp(temp)} caption={caption(r.field, copy.climate.program.temp)} disabled={tempOff}
              downLabel={copy.climate.program.lower(r.period)} upLabel={copy.climate.program.raise(r.period)}
              onDown={() => nudgeTemp(-r.field.step)} onUp={() => nudgeTemp(r.field.step)} />
            <Stepper value={start === null ? copy.common.dash : formatMinutes(start)} caption={caption(r.startField, copy.climate.program.start)} disabled={startOff}
              downLabel={copy.climate.program.earlier(r.period)} upLabel={copy.climate.program.later(r.period)}
              downDisabled={step(-1) === start} upDisabled={step(1) === start}
              onDown={() => moveStart(-1)} onUp={() => moveStart(1)} />
          </div>
        );
      })}
    </div>
  );
}
