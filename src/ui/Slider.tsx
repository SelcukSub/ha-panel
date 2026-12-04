import { useRef, type CSSProperties } from 'react';

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  onChange: (v: number) => void;
  onCommit?: (v: number) => void;
  trackStyle?: CSSProperties;
}

export function Slider({ label, value, min, max, step = 1, disabled, onChange, onCommit, trackStyle }: SliderProps) {
  // Remember the last dragged value: a controlled input may already show the parent's value when the drag ends.
  const lastDragged = useRef<number | null>(null);
  const commit = () => {
    onCommit?.(lastDragged.current ?? value);
    lastDragged.current = null;
  };
  return (
    <input type="range" aria-label={label} min={min} max={max} step={step} value={value} disabled={disabled}
      onChange={(e) => {
        const v = Number(e.target.value);
        lastDragged.current = v;
        onChange(v);
      }}
      onPointerUp={commit}
      onPointerCancel={commit}
      onBlur={() => { if (lastDragged.current !== null) commit(); }}
      onKeyUp={commit}
      className="panel-range h-16 w-full cursor-pointer appearance-none rounded-[20px] disabled:opacity-40"
      style={trackStyle} />
  );
}
