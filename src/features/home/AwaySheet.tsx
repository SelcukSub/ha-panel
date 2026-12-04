import type { AwayPlan } from '../../domain/away';
import { copy } from '../../i18n';
import { inShell } from '../../ui/inShell';

interface AwaySheetProps { plan: AwayPlan; onStart: () => void; onCancel: () => void }

export function AwaySheet({ plan, onStart, onCancel }: AwaySheetProps) {
  return inShell(
    <div className="absolute inset-0 z-[58] flex items-center justify-center bg-black/60" onClick={onCancel}>
      <div role="dialog" aria-modal="true" aria-label={copy.away.title} onClick={(e) => e.stopPropagation()}
        className="flex w-[520px] flex-col gap-5 rounded-[28px] border border-line-3 bg-surface-2 p-7 shadow-[0_20px_60px_rgba(0,0,0,0.6)]">
        <h2 className="m-0 font-display text-[40px] leading-none font-normal">{copy.away.title}</h2>
        {plan.summary.length ? (
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {plan.summary.map((s) => (
              <li key={s} className="flex items-center gap-3 text-[17px] font-semibold">
                <span className="size-2 rounded-full bg-bronze" />{s}
              </li>
            ))}
          </ul>
        ) : <p className="m-0 text-base text-ink-2">{copy.away.nothing}</p>}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onCancel} className="h-[52px] rounded-2xl border border-line-3 px-6 text-[15px] font-bold">{copy.away.cancel}</button>
          <button type="button" onClick={onStart} disabled={!plan.calls.length}
            className="h-[52px] rounded-2xl bg-accent px-7 text-[15px] font-extrabold text-accent-ink disabled:opacity-40">{copy.away.start}</button>
        </div>
      </div>
    </div>
  );
}
