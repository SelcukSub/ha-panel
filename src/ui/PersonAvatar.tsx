import { useState } from 'react';
import type { Presence } from '../domain/security';

/** HA profile photo, or the first letter when there is none (or it fails to load). */
export function PersonAvatar({ person, size = 40 }: { person: Presence; size?: number }) {
  const [broken, setBroken] = useState(false);
  const ring = person.home ? 'ring-2 ring-ok' : 'ring-1 ring-line-3';
  return person.picture && !broken ? (
    <img src={person.picture} alt="" onError={() => setBroken(true)} width={size} height={size}
      className={`shrink-0 rounded-full object-cover ${ring}`} style={{ width: size, height: size }} />
  ) : (
    <span aria-hidden className={`flex shrink-0 items-center justify-center rounded-full bg-[#2A241B] font-bold text-bronze ${ring}`}
      style={{ width: size, height: size, fontSize: size * 0.4 }}>
      {person.name.charAt(0)}
    </span>
  );
}
