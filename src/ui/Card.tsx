import type { ReactNode } from 'react';

type CardHandlers = Partial<Pick<React.HTMLAttributes<HTMLElement>, 'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel' | 'onPointerLeave' | 'onClickCapture' | 'onContextMenu'>>;

interface CardProps extends CardHandlers {
  lit?: boolean;
  className?: string;
  as?: 'section' | 'article' | 'div';
  children: ReactNode;
  'aria-label'?: string;
}

const LIT_BACKGROUND = 'radial-gradient(260px 200px at 85% 0%, rgba(240,190,120,0.26), transparent 70%), #211C15';

export function Card({ lit, className = '', as: Tag = 'div', children, ...rest }: CardProps) {
  return (
    <Tag {...rest}
      className={`rounded-3xl border transition-colors duration-300 ${lit ? 'border-lit-line' : 'border-line bg-surface'} ${className}`}
      style={lit ? { background: LIT_BACKGROUND } : undefined}>
      {children}
    </Tag>
  );
}
