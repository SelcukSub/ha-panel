import { useState } from 'react';
import { Link } from 'react-router';
import { useLongPress } from '../../ui/useLongPress';
import { QuickSheet } from './QuickSheet';
import type { RoomSummary } from '../../domain/rooms';
import { formatTemp, formatPercent, staleness } from '../../domain/format';
import { useNow } from '../../app/useNow';
import { lampCalls } from '../../domain/actions';
import { useHome } from '../../data/store';
import { useControlsEnabled } from '../../app/ConnectionBanner';
import { Card } from '../../ui/Card';
import { Icon } from '../../ui/Icon';
import { copy, intlLocale } from '../../i18n';

function statusLine(s: RoomSummary): string {
  if (s.offline > 0 && s.lightsOn === 0 && s.offline === s.lamps.length) return copy.home.lampsOffline(s.offline);
  if (s.lit) return copy.home.lightsOn(s.lightsOn, s.brightnessPct);
  return copy.home.lightsOff;
}

function climateLine(s: RoomSummary): string {
  const reason = { none: copy.common.noSensor, missing: copy.common.notFound, offline: copy.common.offline, ok: '' }[s.temperatureState];
  if (s.temperature === null) return `${copy.common.dash}° · ${reason.toLocaleLowerCase(intlLocale())}`;
  return `${formatTemp(s.temperature)}${s.humidity !== null ? copy.home.humidity(formatPercent(s.humidity)) : ''}`;
}

/**
 * Room-name size in container-width units, chosen from the longest name in the grid so that every card
 * uses the same size and no name is cut off (one line, same baseline).
 */
export function roomNameScale(names: string[]): number {
  // Width of each name at a 100px bold font; measured with the real font when a canvas is available.
  const ctx = typeof document !== 'undefined' ? document.createElement('canvas').getContext?.('2d') : null;
  const width100 = (n: string) => {
    if (ctx) {
      ctx.font = '700 100px Manrope, "Segoe UI", system-ui, sans-serif';
      return ctx.measureText(n).width;
    }
    return n.length * 60;
  };
  const widest = Math.max(1, ...names.map(width100));
  // The name may use ~96 % of the card's content width; 1cqi = 1 % of it.
  return Math.min(13, 9600 / widest);
}

export function RoomCard({ summary: s, nameScale = 13 }: { summary: RoomSummary; nameScale?: number }) {
  const call = useHome((st) => st.call);
  const enabled = useControlsEnabled();
  const usable = s.lamps.filter((l) => l.available).length;
  const now = useNow();
  const age = s.temperature !== null ? staleness(s.temperatureUpdated, now) : null;
  const [quick, setQuick] = useState(false);
  const press = useLongPress(() => setQuick(true));
  const togglePower = () => lampCalls(s.lamps, !s.lit).forEach((c) => void call(c).catch(() => {}));

  return (
    <>
    <Card as="article" lit={s.lit} aria-label={s.room.name} className="relative flex flex-col gap-1.5 p-5 [container-type:inline-size]" {...press}>
      {/* Fixed to the power button's height so names stay aligned when a room has no usable lamp. */}
      <div className="flex min-h-[52px] items-start justify-between">
        <Icon name={s.room.icon} size={28} className={s.lit ? 'text-[#F3DDB9]' : 'text-ink-3'} />
        {usable > 0 && (
          <button type="button" disabled={!enabled} onClick={togglePower} aria-label={copy.home.roomPower(s.room.name, s.lit)}
            className={`relative z-10 flex size-[52px] items-center justify-center rounded-full disabled:opacity-40 ${
              s.lit ? 'bg-accent text-accent-ink' : 'border border-line-3 bg-[#221F1A] text-[#B8AE9C]'
            }`}>
            <Icon name="power" strokeWidth={2} />
          </button>
        )}
      </div>
      {/* One line at a size derived from the card width, so every card's name sits on the same baseline. */}
      {/* Stretched link: tapping anywhere on the card (except the power button) opens the room. */}
      <Link to={`/room/${s.room.id}`}
        className="mt-auto flex min-h-11 min-w-0 items-center font-bold whitespace-nowrap text-ink no-underline after:absolute after:inset-0 after:rounded-3xl after:content-['']"
        style={{ fontSize: `clamp(13px, ${nameScale.toFixed(2)}cqi, 22px)` }}>
        <span className="min-w-0 truncate">{s.room.name}</span>
      </Link>
      <span className={`truncate text-sm font-semibold ${s.lit ? 'text-[#E6CFA8]' : 'text-ink-3'}`}>{statusLine(s)}</span>
      <span className="truncate text-sm text-[#B8AE9C]">
        {climateLine(s)}
        {age && <span className="text-caution"> · {age}</span>}
      </span>
    </Card>
    {quick && <QuickSheet room={s.room} onClose={() => setQuick(false)} />}
    </>
  );
}
