interface Tab<T extends string> {
  value: T;
  label: string;
}

interface TabsProps<T extends string> {
  label: string;
  value: T;
  tabs: Tab<T>[];
  onChange: (value: T) => void;
}

/** Switches between views of one card; looks like Segmented but is a tab list (views, not a device setting). */
export function Tabs<T extends string>({ label, value, tabs, onChange }: TabsProps<T>) {
  return (
    <div role="tablist" aria-label={label}
      className="grid shrink-0 gap-1 rounded-2xl bg-[#110F0C] p-1"
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
      {tabs.map((t) => (
        <button key={t.value} type="button" role="tab" aria-selected={t.value === value} onClick={() => onChange(t.value)}
          className={`h-11 rounded-xl text-sm font-bold ${t.value === value ? 'bg-line-3 text-ink' : 'text-ink-3'}`}>
          {t.label}
        </button>
      ))}
    </div>
  );
}
