import { useToasts } from './toasts';

export function Toaster() {
  const toasts = useToasts((s) => s.toasts);
  const dismiss = useToasts((s) => s.dismiss);
  if (!toasts.length) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-6 z-[55] flex justify-center">
      {toasts.map((t) => (
        <div key={t.id} role="status"
          className={`pointer-events-auto flex items-center gap-4 rounded-2xl border py-2 pl-5 pr-2 text-[15px] font-semibold shadow-[0_8px_30px_rgba(0,0,0,0.5)] ${
            t.tone === 'error' ? 'border-[#7A3F22] bg-[#2A1A12] text-[#F8C4A6]' : 'border-line-3 bg-surface-3 text-ink'}`}>
          <span className="py-2">{t.message}</span>
          {t.action && (
            <button type="button" onClick={() => { t.action!.run(); dismiss(t.id); }}
              className="h-11 rounded-xl bg-accent px-4 text-sm font-bold text-accent-ink">
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
