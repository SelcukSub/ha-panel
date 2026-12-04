import type { ReactNode } from 'react';

interface StepperProps {
  value: ReactNode;
  caption?: string;
  onDown: () => void;
  onUp: () => void;
  downLabel: string;
  upLabel: string;
  disabled?: boolean;
  /** One direction is at its limit. */
  downDisabled?: boolean;
  upDisabled?: boolean;
}

const stepButton =
  'flex size-[52px] items-center justify-center rounded-2xl border border-line-3 bg-[#221F1A] text-2xl leading-none disabled:opacity-40';

export function Stepper({ value, caption, onDown, onUp, downLabel, upLabel, disabled, downDisabled, upDisabled }: StepperProps) {
  return (
    <div className="flex items-center gap-2">
      <button type="button" aria-label={downLabel} disabled={disabled || downDisabled} onClick={onDown} className={stepButton}>−</button>
      <span className="flex w-[76px] flex-col items-center">
        <span className="text-[22px] font-bold tabular-nums">{value}</span>
        {caption && <span className="text-[11px] uppercase tracking-[0.6px] text-ink-3">{caption}</span>}
      </span>
      <button type="button" aria-label={upLabel} disabled={disabled || upDisabled} onClick={onUp} className={stepButton}>+</button>
    </div>
  );
}
