import { panelConfigSchema, type PanelConfig } from './schema';

export type LoadResult = { ok: true; config: PanelConfig } | { ok: false; issues: string[] };

export function parseConfig(raw: unknown): LoadResult {
  const parsed = panelConfigSchema.safeParse(raw);
  if (parsed.success) return { ok: true, config: parsed.data };
  return { ok: false, issues: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) };
}

export async function loadConfig(url = './panel.config.json'): Promise<LoadResult> {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return { ok: false, issues: [`${url}: HTTP ${res.status}`] };
    return parseConfig(await res.json());
  } catch (err) {
    return { ok: false, issues: [`${url}: ${err instanceof Error ? err.message : String(err)}`] };
  }
}
