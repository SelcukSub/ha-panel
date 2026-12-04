import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { trendRange, type TrendPoint } from '../../domain/comfort';
import { formatClock } from '../../domain/format';
import { copy } from '../../i18n';

const W = 300;
const H = 88;
const PAD_Y = 8;
// Keep the readout visible for a moment after the finger lifts.
const READOUT_HOLD_MS = 2500;

interface Props {
  title: string;
  points: TrendPoint[];
  color: string;
  format: (v: number) => string;
  /** Smallest value span drawn, so a flat night does not look like a storm. */
  minSpan: number;
  status: 'loading' | 'ok' | 'failed';
}

export function TrendChart({ title, points, color, format, minSpan, status }: Props) {
  const [active, setActive] = useState<number | null>(null);
  const hold = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(hold.current), []);

  const range = trendRange(points);
  const drawable = status === 'ok' && points.length >= 2 && range;
  const t0 = points[0]?.t ?? 0;
  const t1 = points.at(-1)?.t ?? 1;
  const mid = range ? (range.min.v + range.max.v) / 2 : 0;
  const span = range ? Math.max(minSpan, range.max.v - range.min.v) : 1;
  const lo = mid - span / 2;
  const x = (t: number) => ((t - t0) / Math.max(1, t1 - t0)) * W;
  const y = (v: number) => PAD_Y + (1 - (v - lo) / span) * (H - PAD_Y * 2);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join('');

  const pick = (e: PointerEvent<HTMLDivElement>) => {
    if (!drawable) return;
    const box = e.currentTarget.getBoundingClientRect();
    const t = t0 + ((e.clientX - box.left) / box.width) * (t1 - t0);
    let best = 0;
    points.forEach((p, i) => { if (Math.abs(p.t - t) < Math.abs(points[best].t - t)) best = i; });
    clearTimeout(hold.current);
    setActive(best);
  };
  const release = () => {
    clearTimeout(hold.current);
    hold.current = setTimeout(() => setActive(null), READOUT_HOLD_MS);
  };

  const sel = active !== null ? points[active] : null;
  const readout = sel ? copy.climate.trendAt(formatClock(new Date(sel.t)), format(sel.v))
    : range ? copy.climate.trendMinMax(format(range.min.v), format(range.max.v)) : '';
  const summary = range ? `${title}, ${copy.climate.trend}: ${copy.climate.trendMinMax(format(range.min.v), format(range.max.v))}` : title;

  return (
    <figure className="m-0 flex min-h-0 min-w-0 flex-col gap-1.5">
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-[1.2px] text-ink-3">{title}</span>
        <span data-testid="trend-readout" className="truncate text-xs tabular-nums text-ink-2">{drawable ? readout : ''}</span>
      </figcaption>
      {drawable ? (
        <div role="img" aria-label={summary} className="relative min-h-14 max-h-40 grow touch-none"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pick(e); }}
          onPointerMove={(e) => { if (e.buttons || e.pointerType !== 'mouse') pick(e); }}
          onPointerUp={release} onPointerCancel={release}>
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="#2A2620" strokeDasharray="2 4" vectorEffect="non-scaling-stroke" />
            <line x1="0" x2={W} y1={H - 0.5} y2={H - 0.5} stroke="#2A2620" vectorEffect="non-scaling-stroke" />
            <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            {sel && <line x1={x(sel.t)} x2={x(sel.t)} y1="0" y2={H} stroke="#C9C0B0" strokeWidth="1" vectorEffect="non-scaling-stroke" />}
          </svg>
          {/* Markers are HTML so they stay round under the non-uniform SVG scale. */}
          {[sel ?? points.at(-1)!].map((p) => (
            <span key={p.t} className="pointer-events-none absolute size-2.5 rounded-full"
              style={{ left: `${(x(p.t) / W) * 100}%`, top: `${(y(p.v) / H) * 100}%`, marginLeft: -5, marginTop: -5, background: color, boxShadow: '0 0 0 2px #161410' }} />
          ))}
        </div>
      ) : (
        <p className="m-0 flex min-h-14 grow items-center text-[13px] text-ink-3">
          {status === 'loading' ? copy.climate.trendLoading : copy.climate.trendEmpty}
        </p>
      )}
    </figure>
  );
}
