import { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { Icon, type IconKey } from '../ui/Icon';
import { copy } from '../i18n';
import { useConfig } from './bootstrap';
import { useHome } from '../data/store';
import { systemIssues } from '../domain/system';

const STORAGE_KEY = 'ha-panel.sidebar-open';

const items = (): { to: string; label: string; icon: IconKey; ready: boolean }[] => [
  { to: '/', label: copy.nav.home, icon: 'home', ready: true },
  { to: '/rooms', label: copy.nav.rooms, icon: 'grid', ready: true },
  { to: '/lights', label: copy.nav.lights, icon: 'bulb', ready: true },
  { to: '/climate', label: copy.nav.climate, icon: 'thermo', ready: true },
  { to: '/energy', label: copy.nav.energy, icon: 'chart', ready: true },
  { to: '/security', label: copy.nav.security, icon: 'shield', ready: true },
  { to: '/cameras', label: copy.nav.cameras, icon: 'camera', ready: true },
  { to: '/devices', label: copy.nav.devices, icon: 'bolt', ready: true },
  { to: '/system', label: copy.nav.system, icon: 'gear', ready: true },
];

function readOpen(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function Sidebar() {
  const [open, setOpen] = useState(readOpen);
  const { pathname } = useLocation();
  // Room pages belong to Home, so Home stays highlighted there.
  const homeActive = pathname === '/';
  // A room page belongs to Odalar.
  const roomsActive = pathname === '/rooms' || pathname.startsWith('/room/');
  const config = useConfig();
  const issues = useHome((s) => systemIssues(config, s.entities));
  const toggle = () => {
    const next = !open;
    setOpen(next);
    try {
      localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // Storage can be blocked; the menu then just resets on reload.
    }
  };
  const item = 'flex h-14 items-center gap-3.5 rounded-2xl px-4 text-base font-semibold';
  const activeItem = 'bg-[#2A241B] font-bold text-accent';
  const idleItem = 'text-[#B8AE9C]';

  return (
    <>
      <nav aria-label={copy.a11y.mainMenu}
        className="h-full shrink-0 overflow-hidden border-r border-[#221F1A] bg-[#12110E] transition-[width] duration-[280ms] ease-[cubic-bezier(0.2,0.8,0.2,1)]"
        style={{ width: open ? 216 : 0 }}>
        <div className="flex h-full w-[216px] flex-col gap-2 px-4 py-6">
          <button type="button" aria-label={copy.nav.hideMenu} onClick={toggle}
            className="mb-5 flex size-12 items-center justify-center self-end rounded-[14px] border border-line-2 bg-surface-2 text-ink-2">
            <Icon name="chevronLeft" size={20} strokeWidth={2} />
          </button>
          {items().map((it) =>
            it.to === '/' || it.to === '/rooms' ? (
              // Ev and Odalar decide "active" themselves: a room page belongs to Odalar, not Ev.
              <Link key={it.to} to={it.to} aria-current={(it.to === '/' ? homeActive : roomsActive) ? 'page' : undefined}
                className={`${item} ${(it.to === '/' ? homeActive : roomsActive) ? activeItem : idleItem}`}>
                <Icon name={it.icon} />
                {it.label}
              </Link>
            ) : it.ready ? (
              <NavLink key={it.to} to={it.to}
                className={({ isActive }) => `${item} ${isActive ? activeItem : idleItem}`}>
                <Icon name={it.icon} />
                {it.label}
                {it.to === '/system' && issues > 0 && (
                  <span aria-label={copy.sidebar.issues(issues)} className="ml-auto rounded-full bg-caution-bg px-2 py-0.5 text-xs font-bold text-caution">{issues}</span>
                )}
              </NavLink>
            ) : (
              <span key={it.to} aria-disabled="true" title={copy.nav.soon} className={`${item} text-[#6F685D]`}>
                <Icon name={it.icon} />
                {it.label}
              </span>
            ),
          )}
        </div>
      </nav>
      {!open && (
        <button type="button" aria-label={copy.nav.showMenu} onClick={toggle}
          className="absolute left-0 top-[356px] z-40 flex h-[88px] w-[30px] items-center justify-center rounded-r-2xl border border-l-0 border-[#3A342B] bg-surface-3 text-bronze">
          <Icon name="chevronRight" size={18} strokeWidth={2} />
        </button>
      )}
    </>
  );
}
