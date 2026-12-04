import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { StatusChip } from '../../domain/chips';
import { copy } from '../../i18n';

const toneClass: Record<StatusChip['tone'], string> = {
  neutral: 'border-line-2 bg-surface-2 text-ink-2',
  active: 'border-[#6B5537] bg-[#221C15] text-[#E6CFA8]',
  caution: 'border-caution-line bg-caution-bg text-[#F6D7AE]',
};

const dotClass: Record<StatusChip['tone'], string> = {
  neutral: 'bg-ink-3',
  active: 'bg-accent',
  caution: 'bg-caution',
};

export const chipClass = 'flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-[15px] font-semibold whitespace-nowrap no-underline';

export function StatusChips({ chips, leading }: { chips: StatusChip[]; leading?: ReactNode }) {
  if (chips.length === 0 && !leading) return null;
  return (
    <nav aria-label={copy.chips.label} className="flex shrink-0 gap-2 overflow-hidden px-9 pt-4">
      {leading}
      {chips.map((c) => {
        const cls = `${chipClass} ${toneClass[c.tone]}`;
        const body = <><span aria-hidden className={`size-2 rounded-full ${dotClass[c.tone]}`} />{c.label}</>;
        return c.to
          ? <Link key={c.id} to={c.to} className={cls}>{body}</Link>
          : <span key={c.id} className={cls}>{body}</span>;
      })}
    </nav>
  );
}
