interface ToggleProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}

export function Toggle({ checked, onChange, label, disabled }: ToggleProps) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`flex h-11 w-[68px] shrink-0 items-center rounded-full p-1 transition-colors duration-[120ms] disabled:opacity-40 ${
        checked ? 'justify-end bg-accent' : 'justify-start bg-line-3'
      }`}>
      <span className="size-9 rounded-full bg-[#FFFDF8]" />
    </button>
  );
}
