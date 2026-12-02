export type IconName =
  | 'home' | 'map' | 'list' | 'person' | 'check'
  | 'next' | 'phone' | 'nav' | 'back' | 'box' | 'building' | 'truck';

const PATHS: Record<IconName, string> = {
  home:     'M3 12L12 3l9 9M5 10v9h5v-5h4v5h5v-9',
  map:      'M9 20l-5-2V4l5 2m0 14l6-2m-6 2V6m6 12l5 2V4l-5-2m0 14V6',
  list:     'M4 6h16M4 12h16M4 18h16',
  person:   'M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8',
  check:    'M5 13l4 4L19 7',
  next:     'M9 18l6-6-6-6',
  phone:    'M22 16.9v3a2 2 0 01-2.18 2 19.8 19.8 0 01-8.63-3.07A19.5 19.5 0 013.08 12.5 19.8 19.8 0 01.02 3.9 2 2 0 012 1.72h3.09A2 2 0 017 3.5c.26.98.6 1.93 1 2.84a2 2 0 01-.45 2.11L6.3 9.73A16 16 0 0014.26 17.7l1.27-1.27a2 2 0 012.11-.45c.9.4 1.86.74 2.84 1a2 2 0 011.78 1.9z',
  nav:      'M12 2L4.5 20.29l.71.71L12 18l6.79 3 .71-.71z',
  back:     'M15 18l-6-6 6-6',
  box:      'M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16zM3.27 6.96L12 12.01l8.73-5.05M12 22.08V12',
  building: 'M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2zM9 22V12h6v10',
  truck:    'M1 3h15v13H1zM16 8h4l3 4v5h-7V8zM5.5 21a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM20.5 21a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
};

type Props = { name: IconName; size?: number };

export function Icon({ name, size = 24 }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
