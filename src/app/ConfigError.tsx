import { copy } from '../i18n';

export function ConfigError({ issues }: { issues: string[] }) {
  return (
    <main className="flex h-full flex-col justify-center gap-4 p-16">
      <h1 className="font-display text-5xl">{copy.config.invalid}</h1>
      <ul className="space-y-2 text-ink-2">
        {issues.map((i) => <li key={i}><code>{i}</code></li>)}
      </ul>
    </main>
  );
}
