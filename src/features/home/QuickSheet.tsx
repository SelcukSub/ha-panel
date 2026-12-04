import { Link } from 'react-router';
import type { RoomConfig } from '../../config/schema';
import { useControlsEnabled } from '../../app/ConnectionBanner';
import { useRoomLights } from '../room/useRoomLights';
import { lampCalls } from '../../domain/actions';
import { Slider } from '../../ui/Slider';
import { Icon } from '../../ui/Icon';
import { copy } from '../../i18n';
import { inShell } from '../../ui/inShell';

/** Bottom sheet with the essentials of a room, opened by a long press on its card. */
export function QuickSheet({ room, onClose }: { room: RoomConfig; onClose: () => void }) {
  const enabled = useControlsEnabled();
  const lights = useRoomLights(room);
  if (!lights) return null;
  const { s, dimmable, bri, rgb, onBri, commit, scenes, fire } = lights;

  return inShell(
    <div className="absolute inset-0 z-[58] flex items-center justify-center bg-black/55" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={room.name} onClick={(e) => e.stopPropagation()}
        className="flex w-[720px] flex-col gap-5 rounded-[28px] border border-line-3 bg-surface-2 p-6 shadow-[0_20px_60px_rgba(0,0,0,0.6)]">
        <div className="flex items-center gap-4">
          <Icon name={room.icon} size={28} className="text-bronze" />
          <div className="flex grow flex-col">
            <h2 className="m-0 text-2xl font-bold">{room.name}</h2>
            <span className={`text-sm font-semibold ${s.lit ? 'text-accent' : 'text-ink-3'}`}>
              {s.lit ? copy.room.lampsOn(s.lightsOn, s.lamps.length) : copy.common.off}
            </span>
          </div>
          <Link to={`/room/${room.id}`} className="flex h-11 items-center rounded-xl border border-line-3 px-4 text-sm font-bold text-ink no-underline">{copy.quick.openRoom}</Link>
          <button type="button" disabled={!enabled} onClick={() => fire(lampCalls(s.lamps, !s.lit))} aria-label={copy.home.roomPower(room.name, s.lit)}
            className="flex size-14 items-center justify-center rounded-full disabled:opacity-40"
            style={s.lit ? { background: `rgb(${rgb})`, color: '#2A1F12' } : { background: '#221F1A', border: '1px solid #3A352D', color: '#B8AE9C' }}>
            <Icon name="power" size={24} strokeWidth={2} />
          </button>
          <button type="button" aria-label={copy.quick.close} onClick={onClose}
            className="flex size-11 items-center justify-center rounded-xl border border-line-3 text-ink-2"><Icon name="close" size={20} strokeWidth={2} /></button>
        </div>
        {dimmable.length > 0 && (
          <div className={`flex flex-col gap-2 ${s.lit ? '' : 'opacity-40'}`}>
            <span className="flex justify-between text-[15px] text-ink-2">{copy.room.brightness}<b className="text-ink">{copy.time.percent(bri)}</b></span>
            <Slider label={copy.room.brightness} value={bri} min={1} max={100} disabled={!enabled} onChange={onBri} onCommit={commit}
              trackStyle={{ background: `linear-gradient(90deg, rgba(${rgb},0.95) ${bri}%, #2A251E ${bri}%)` }} />
          </div>
        )}
        {scenes.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {scenes.map((sc) => (
              <button key={sc.entityId} type="button" disabled={!enabled}
                onClick={() => fire([{ domain: 'scene', service: 'turn_on', entityId: sc.entityId }])}
                className="h-12 rounded-[14px] border border-line-3 px-4 text-[15px] font-bold disabled:opacity-40">
                {String(sc.attributes.name ?? sc.entityId)}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
