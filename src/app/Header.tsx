import type { ReactNode } from 'react';
import { useNow } from './useNow';
import { formatClock, formatDate } from '../domain/format';

interface HeaderProps {
  title?: ReactNode;
  subtitle?: ReactNode;
  left?: ReactNode;
  right?: ReactNode;
}

export function Header({ title, subtitle, left, right }: HeaderProps) {
  const now = useNow();
  return (
    <header className="flex h-[104px] shrink-0 items-center justify-between px-9 pt-6">
      <div className="flex items-center gap-5">
        {left}
        <div className="flex flex-col gap-1.5">
          {title && <h1 className="font-display text-[52px] leading-[0.95] font-normal">{title}</h1>}
          {subtitle && (
            // The status line under every title is what people read first, so it is set large and bold.
            <span className="text-[19px] font-semibold leading-snug text-ink">{subtitle}</span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-8">
        {right}
        <div className="flex flex-col items-end gap-0.5">
          <span className="font-display text-[40px] leading-[0.9]">{formatClock(now)}</span>
          <span className="text-[13px] text-ink-3">{formatDate(now)}</span>
        </div>
      </div>
    </header>
  );
}
