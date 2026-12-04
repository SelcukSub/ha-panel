import { useConfig } from '../../app/bootstrap';
import { Header } from '../../app/Header';
import { useHome } from '../../data/store';
import { roomSummary } from '../../domain/rooms';
import { RoomCard, roomNameScale } from '../home/RoomCard';
import { copy } from '../../i18n';

/** All rooms at a glance; tap opens the room, long-press opens quick controls (same card as Home). */
export function RoomsPage() {
  const config = useConfig();
  const entities = useHome((s) => s.entities);
  const summaries = config.rooms.map((r) => roomSummary(r, entities, config.hidden, config.labels));
  const lit = summaries.filter((s) => s.lit).length;
  return (
    <>
      <Header title={copy.nav.rooms} subtitle={copy.rooms.summary(summaries.length, lit)} />
      <main className="grid min-h-0 grow auto-rows-fr grid-cols-3 gap-4 px-9 pb-7 pt-[18px]">
        {summaries.map((s) => <RoomCard key={s.room.id} summary={s} nameScale={roomNameScale(summaries.map((x) => x.room.name))} />)}
      </main>
    </>
  );
}
