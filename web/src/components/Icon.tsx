import type { ReactNode } from 'react';

// Line icons from the customer-side prototype (MS-V1-KundeSide). Colours come from CSS via currentColor;
// the accent part uses the cognac token.
export type IconName =
  | 'back'
  | 'check'
  | 'home'
  | 'reels'
  | 'person'
  | 'bag'
  | 'shield'
  | 'door'
  | 'shed'
  | 'garage'
  | 'gift'
  | 'alert'
  | 'calendar'
  | 'play';

type Props = { name: IconName; size?: number };

const ACCENT = 'var(--vasko-cognac)';

export function Icon({ name, size = 24 }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={name === 'bag' ? '0 0 32 32' : '0 0 24 24'}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flex: 'none' }}
    >
      {SHAPES[name]}
    </svg>
  );
}

const SHAPES: Record<IconName, ReactNode> = {
  back: <path d="M15 5l-7 7 7 7" strokeWidth={3} />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" strokeWidth={3} />,
  home: <path d="M3.5 10.5L12 3.5l8.5 7V20a1 1 0 0 1-1 1h-4.5v-6h-6v6H4.5a1 1 0 0 1-1-1z" />,
  reels: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <path d="M3 8.5h18M8 3l3 5.5M14 3l3 5.5" />
      <path d="M10 12.2v5.6l4.8-2.8z" fill="currentColor" strokeWidth={1} />
    </>
  ),
  person: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7z" />
    </>
  ),
  bag: (
    <>
      <path d="M6 11h20l-1.6 16a2 2 0 0 1-2 1.8H9.6a2 2 0 0 1-2-1.8z" fill="currentColor" stroke="none" />
      <path d="M11 11V8a5 5 0 0 1 10 0v3" stroke={ACCENT} strokeWidth={2.4} />
      <rect x="7" y="17" width="18" height="3" fill={ACCENT} stroke="none" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" />
      <path d="M8.5 12l2.5 2.5 4.5-5" stroke={ACCENT} />
    </>
  ),
  door: (
    <>
      <path d="M5 21V4h11v17" />
      <path d="M3 21h18" />
      <circle cx="13" cy="12.5" r="1" fill={ACCENT} stroke="none" />
    </>
  ),
  shed: (
    <>
      <path d="M4 21V10l8-6 8 6v11" />
      <path d="M9 21v-6h6v6" />
    </>
  ),
  garage: (
    <>
      <path d="M3 21V9l9-5 9 5v12" />
      <path d="M7 21v-8h10v8" />
      <path d="M7 16h10" />
    </>
  ),
  gift: (
    <>
      <rect x="3.5" y="9" width="17" height="11.5" rx="2" />
      <path d="M2.5 9h19M12 9v11.5" />
      <path d="M12 9c-1.5-3.5-5.5-4-5.5-1.5S10 9 12 9zM12 9c1.5-3.5 5.5-4 5.5-1.5S14 9 12 9z" />
    </>
  ),
  alert: (
    <>
      <circle cx="12" cy="12" r="9" stroke={ACCENT} />
      <path d="M12 7.5v5.5" stroke={ACCENT} />
      <circle cx="12" cy="16.5" r="0.6" fill={ACCENT} stroke={ACCENT} />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  play: <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none" />,
};
