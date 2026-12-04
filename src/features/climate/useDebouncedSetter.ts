import { useEffect, useRef, useState } from 'react';
import { useHome } from '../../data/store';
import type { ServiceCall } from '../../data/source';

// Waits for the user to stop tapping before sending, so a device or helper gets one command instead of five.
const DEBOUNCE_MS = 600;
// If HA never reports the sent value (clamped, schedule override), show the real value again.
const RESYNC_MS = 5000;

/**
 * A stepper value that shows taps immediately and sends only the last one to HA.
 * A pending value is still sent when the control unmounts (room or tab switched mid-tap).
 */
export function useDebouncedSetter(reported: number | null, toCall: (value: number) => ServiceCall) {
  const call = useHome((s) => s.call);
  const [local, setLocal] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const resync = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pending = useRef<ServiceCall | null>(null);

  // Drop the local value once HA reports it, so later external changes show up.
  useEffect(() => {
    if (local !== null && reported === local) setLocal(null);
  }, [reported, local]);
  const flush = () => {
    clearTimeout(timer.current);
    const c = pending.current;
    pending.current = null;
    if (!c) return;
    void call(c).catch(() => setLocal(null));
    clearTimeout(resync.current);
    resync.current = setTimeout(() => setLocal(null), RESYNC_MS);
  };
  const flushRef = useRef(flush);
  flushRef.current = flush;
  useEffect(() => () => {
    flushRef.current();
    clearTimeout(resync.current);
  }, []);

  const set = (next: number) => {
    setLocal(next);
    clearTimeout(resync.current);
    pending.current = toCall(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, DEBOUNCE_MS);
  };
  return { shown: local ?? reported, set };
}
