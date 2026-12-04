import { useEffect, useMemo, useRef, useState } from 'react';
import { useConfig } from '../../app/bootstrap';
import { useHome } from '../../data/store';
import type { ServiceCall } from '../../data/source';
import type { RoomConfig } from '../../config/schema';
import { roomSummary } from '../../domain/rooms';
import { isAvailable } from '../../domain/entities';
import { throttle } from '../../domain/throttle';
import { kelvinToRgb } from '../../domain/color';

const SEND_INTERVAL_MS = 250;
// After a drag, keep showing the dragged value until HA has had time to report the new state.
const RESYNC_MS = 1000;

/** Room light state and throttled brightness / colour-temperature control, shared by the room page and quick controls. */
export function useRoomLights(room: RoomConfig | undefined) {
  const config = useConfig();
  const entities = useHome((s) => s.entities);
  const call = useHome((s) => s.call);

  // Separate throttles, so dragging one slider never swallows the other's last value.
  const sendBri = useMemo(() => throttle((c: ServiceCall) => void call(c).catch(() => {}), SEND_INTERVAL_MS), [call]);
  const sendK = useMemo(() => throttle((c: ServiceCall) => void call(c).catch(() => {}), SEND_INTERVAL_MS), [call]);
  const [localBri, setLocalBri] = useState<number | null>(null);
  const [localK, setLocalK] = useState<number | null>(null);
  const resync = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => {
    // Leaving mid-drag still delivers the last value.
    sendBri.flush();
    sendK.flush();
    clearTimeout(resync.current);
  }, [sendBri, sendK]);

  if (!room) return null;

  const s = roomSummary(room, entities, config.hidden, config.labels);
  const dimmable = s.lamps.filter((l) => l.available && l.dimmable).map((l) => l.entityId);
  // HA silently ignores unknown entity ids, so only use the group when it actually exists.
  const target: string | string[] = room.lightGroup && isAvailable(entities[room.lightGroup]) ? room.lightGroup : dimmable;
  const firstOn = s.lamps.find((l) => l.on && l.kelvin !== null);
  const bri = localBri ?? s.brightnessPct ?? 100;
  const kelvin = localK ?? firstOn?.kelvin ?? 2700;
  const [r, g, b] = kelvinToRgb(kelvin);

  const onBri = (v: number) => {
    clearTimeout(resync.current);
    setLocalBri(v);
    sendBri({ domain: 'light', service: 'turn_on', entityId: target, data: { brightness_pct: v } });
  };
  const onK = (v: number) => {
    clearTimeout(resync.current);
    setLocalK(v);
    sendK({ domain: 'light', service: 'turn_on', entityId: target, data: { color_temp_kelvin: v } });
  };
  const commit = () => {
    sendBri.flush();
    sendK.flush();
    clearTimeout(resync.current);
    resync.current = setTimeout(() => {
      setLocalBri(null);
      setLocalK(null);
    }, RESYNC_MS);
  };

  const scenes = Object.values(entities)
    .filter((e) => e.entityId.startsWith('scene.') && e.attributes.group_name === room.name)
    .filter((e, i, all) => all.findIndex((o) => o.attributes.name === e.attributes.name) === i);

  const fire = (calls: ServiceCall[]) => calls.forEach((c) => void call(c).catch(() => {}));

  return { s, dimmable, bri, kelvin, rgb: `${r},${g},${b}`, onBri, onK, commit, scenes, fire };
}
