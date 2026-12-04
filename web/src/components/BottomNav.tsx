import { Link } from 'react-router';
import { Icon } from './Icon';
import type { IconName } from './Icon';

export type NavTab = 'hjem' | 'reels' | 'profil';

const TABS: { tab: NavTab; to: string; label: string; icon: IconName }[] = [
  { tab: 'hjem', to: '/', label: 'Hjem', icon: 'home' },
  { tab: 'reels', to: '/reels', label: 'Reels', icon: 'reels' },
  { tab: 'profil', to: '/profil', label: 'Profil', icon: 'person' },
];

type Props = { current: NavTab; dark?: boolean };

export function BottomNav({ current, dark = false }: Props) {
  return (
    <nav aria-label="Hovedmeny" className={dark ? 'bottom-nav bottom-nav--dark' : 'bottom-nav'}>
      {TABS.map(({ tab, to, label, icon }) => (
        <Link key={tab} to={to} aria-current={tab === current ? 'page' : undefined}>
          <Icon name={icon} size={26} />
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}
