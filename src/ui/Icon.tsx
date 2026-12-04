import type { IconName } from '../config/schema';

export type IconKey =
  | IconName
  | 'home' | 'bulb' | 'thermo' | 'shield' | 'camera' | 'bolt'
  | 'chevronLeft' | 'chevronRight' | 'chevronUp' | 'chevronDown' | 'arrowLeft' | 'window' | 'cloud' | 'speaker' | 'alert' | 'gear' | 'chart' | 'close' | 'grid' | 'cart' | 'check' | 'trash' | 'plus' | 'timer' | 'map';

const PATHS: Record<IconKey, string[]> = {
  sofa: ['M4 11V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3', 'M2 13a2 2 0 0 1 4 0v2h12v-2a2 2 0 0 1 4 0v5H2z', 'M5 18v2M19 18v2'],
  kitchen: ['M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10', 'M17 21V3c-2 1-3 4-3 7h3'],
  bed: ['M3 7v12M3 16h18v3M21 16v-3a3 3 0 0 0-3-3h-8v6', 'M8 12a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z'],
  star: ['M12 3l2.6 5.5 6 .8-4.4 4.2 1.1 6L12 16.6 6.7 19.5l1.1-6L3.4 9.3l6-.8z'],
  bath: ['M4 12h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z', 'M6 12V6a2 2 0 0 1 4 0', 'M7 19l-1 2M17 19l1 2'],
  door: ['M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17M4 21h16', 'M14.5 12h.01'],
  leaf: ['M5 19c0-8 5-13 14-14-1 9-6 14-14 14z', 'M5 19 13 11'],
  sunrise: ['M12 3v3M5.6 8.6l1.4 1.4M18.4 8.6 17 10M3 17h18M7 17a5 5 0 0 1 10 0'],
  moon: ['M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z'],
  power: ['M12 3v9', 'M6.4 6.6a8 8 0 1 0 11.2 0'],
  vacuum: ['M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z', 'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'],
  home: ['M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z'],
  bulb: ['M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z'],
  thermo: ['M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z'],
  shield: ['M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z'],
  camera: ['M5 6h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z', 'm15 10 6-3.5v11L15 14z'],
  bolt: ['M13 2 4 14h7l-1 8 9-12h-7z'],
  chevronLeft: ['m15 6-6 6 6 6'],
  chevronRight: ['m9 6 6 6-6 6'],
  chevronUp: ['m6 15 6-6 6 6'],
  chevronDown: ['m6 9 6 6 6-6'],
  arrowLeft: ['M19 12H5M11 6l-6 6 6 6'],
  window: ['M5 3h14a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z', 'M12 3v18M4 12h16'],
  gear: ['M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z'],
  grid: ['M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'],
  close: ['M6 6l12 12M18 6 6 18'],
  chart: ['M4 20V10M10 20V4M16 20v-7M22 20H2'],
  speaker: ['M11 5 6 9H3v6h3l5 4z', 'M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13'],
  alert: ['M12 3 2 20h20z', 'M12 10v4M12 17h.01'],
  cloud: ['M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.1 11 3.5 3.5 0 0 0 7 18z'],
  cart: ['M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L20 8H6.2', 'M9 20h.01M17 20h.01'],
  check: ['M5 12.5 10 17 19 7'],
  trash: ['M4 7h16M10 11v6M14 11v6', 'M6 7l1 13h10l1-13M9 7V4h6v3'],
  plus: ['M12 5v14M5 12h14'],
  map: ['M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z', 'M9 4v14M15 6v14'],
  timer: ['M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M12 9v4l2.5 2M10 2h4'],
};

interface IconProps {
  name: IconKey;
  size?: number;
  className?: string;
  strokeWidth?: number;
}

export function Icon({ name, size = 22, className, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      {PATHS[name].map((d) => <path key={d} d={d} />)}
    </svg>
  );
}
