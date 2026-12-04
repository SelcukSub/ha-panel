import { Header } from '../../app/Header';
import { useHome } from '../../data/store';
import { Icon } from '../../ui/Icon';
import { copy } from '../../i18n';

export function CamerasPage() {
  const entities = useHome((s) => s.entities);
  const cameras = Object.values(entities).filter((e) => e.entityId.startsWith('camera.'));

  return (
    <>
      <Header title={copy.cameras.title} subtitle={cameras.length ? copy.cameras.count(cameras.length) : undefined} />
      <main className="flex min-h-0 grow flex-col px-9 pb-7 pt-[18px]">
        {cameras.length === 0 ? (
          <section className="flex grow flex-col items-center justify-center gap-6 rounded-[28px] border border-dashed border-line-2 bg-surface px-10 text-center">
            <span className="flex size-24 items-center justify-center rounded-[30px] bg-[#221F1A] text-bronze">
              <Icon name="camera" size={44} strokeWidth={1.4} />
            </span>
            <div className="flex max-w-[560px] flex-col gap-3">
              <h2 className="m-0 font-display text-[44px] leading-none font-normal">{copy.cameras.emptyTitle}</h2>
              <p className="m-0 text-base leading-relaxed text-ink-2">{copy.cameras.emptyBody}</p>
            </div>
            <ol className="m-0 flex list-none gap-3 p-0">
              {copy.cameras.emptySteps.map((step, i) => (
                <li key={step} className="flex items-center gap-2.5 rounded-2xl border border-line-2 bg-surface-2 px-4 py-3 text-sm font-semibold text-ink-2">
                  <span className="flex size-7 items-center justify-center rounded-full bg-[#2A241B] text-[13px] font-bold text-bronze">{i + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
          </section>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            {cameras.map((c) => (
              <section key={c.entityId} aria-label={String(c.attributes.friendly_name ?? c.entityId)}
                className="flex aspect-video flex-col justify-end rounded-3xl border border-line bg-gradient-to-br from-[#2B2A26] to-[#1A1917] p-5">
                <span className="text-lg font-bold">{String(c.attributes.friendly_name ?? c.entityId)}</span>
                <span className="text-[13px] text-ink-3">{copy.cameras.live}</span>
              </section>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
