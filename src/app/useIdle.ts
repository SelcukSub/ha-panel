import { useCallback, useEffect, useRef, useState } from 'react';

/** Idle after `ms` without touches or keys. Never while a finger is still down (dragging a slider). */
export function useIdle(ms: number) {
  const [idle, setIdle] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pressed = useRef(false);

  const arm = useCallback(() => {
    clearTimeout(timer.current);
    if (!pressed.current) timer.current = setTimeout(() => setIdle(true), ms);
  }, [ms]);

  useEffect(() => {
    const down = () => { pressed.current = true; clearTimeout(timer.current); };
    const up = () => { pressed.current = false; arm(); };
    document.addEventListener('pointerdown', down, true);
    document.addEventListener('pointerup', up, true);
    document.addEventListener('pointercancel', up, true);
    document.addEventListener('keydown', arm, true);
    arm();
    return () => {
      clearTimeout(timer.current);
      document.removeEventListener('pointerdown', down, true);
      document.removeEventListener('pointerup', up, true);
      document.removeEventListener('pointercancel', up, true);
      document.removeEventListener('keydown', arm, true);
    };
  }, [arm]);

  const wake = useCallback(() => {
    setIdle(false);
    arm();
  }, [arm]);

  return { idle, wake };
}
