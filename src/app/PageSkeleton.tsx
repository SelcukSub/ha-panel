/** Placeholder shapes shown until the first entity snapshot, so nothing flashes "Not found" or "—". */
export function PageSkeleton() {
  const block = 'animate-pulse rounded-3xl bg-surface';
  return (
    <div data-testid="page-skeleton" aria-busy="true" className="flex grow flex-col gap-5 px-9 pb-7 pt-6">
      <div className="flex items-start justify-between">
        <div className="flex flex-col gap-3">
          <div className="h-12 w-72 animate-pulse rounded-2xl bg-surface" />
          <div className="h-5 w-[420px] animate-pulse rounded-lg bg-surface" />
        </div>
        <div className="h-12 w-28 animate-pulse rounded-2xl bg-surface" />
      </div>
      <div className="grid grow grid-cols-[360px_minmax(0,1fr)] gap-7">
        <div className="flex flex-col gap-4">
          <div className={`h-20 ${block}`} />
          <div className={`h-44 ${block}`} />
        </div>
        <div className="grid grid-cols-3 grid-rows-2 gap-3.5">
          {Array.from({ length: 6 }, (_, i) => <div key={i} className={block} />)}
        </div>
      </div>
    </div>
  );
}
