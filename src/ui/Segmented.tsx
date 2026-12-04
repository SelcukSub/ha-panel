import { useEffect, useState } from 'react';

interface Option<T extends string> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string> {
  label: string;
  value: T | null;
  options: Option<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
  /** Accent the selected segment (e.g. an active heating mode) instead of the neutral selection. */
  accentValue?: T;
}

// Devices like Zigbee valves confirm in 1–3 s; show the tap immediately and fall back if they never do.
const PENDING_TTL_MS = 4000;

export function Segmented<T extends string>({ label, value, options, onChange, disabled, accentValue }: SegmentedProps<T>) {
  const [pending, setPending] = useState<T | null>(null);
  useEffect(() => {
    if (pending === null) return;
    if (pending === value) {
      setPending(null);
      return;
    }
    const id = setTimeout(() => setPending(null), PENDING_TTL_MS);
    return () => clearTimeout(id);
  }, [pending, value]);

  const shown = pending ?? value;
  return (
    <div role="radiogroup" aria-label={label}
      className="grid gap-1 rounded-2xl bg-[#110F0C] p-1"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => {
        const selected = o.value === shown;
        const accent = selected && o.value === accentValue;
        return (
          <button key={o.value} type="button" role="radio" aria-checked={selected} disabled={disabled}
            onClick={() => {
              if (selected) return;
              setPending(o.value);
              onChange(o.value);
            }}
            className={`h-11 rounded-xl text-sm font-bold disabled:opacity-40 ${
              accent ? 'bg-accent text-accent-ink' : selected ? 'bg-line-3 text-ink' : 'text-ink-3'
            }`}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
