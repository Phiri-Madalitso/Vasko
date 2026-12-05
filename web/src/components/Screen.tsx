import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router';
import { Logo } from './Logo';
import { Icon } from './Icon';
import { BottomNav } from './BottomNav';
import type { NavTab } from './BottomNav';

type Props = {
  title?: string;
  subtitle?: ReactNode;
  children?: ReactNode;
  /** Where the back link goes. Installed PWAs have no browser back button. */
  back?: string;
  backLabel?: string;
  /** Small text at the right of the header, e.g. "Steg 1 av 4". */
  headerEnd?: ReactNode;
  /** The order flow's step bar under the header. */
  progress?: { step: number; total: number };
  /** The primary action, pinned to the bottom (vasko-design: one primary action per screen). */
  action?: ReactNode;
  /** Shows the bottom navigation with this tab marked. */
  nav?: NavTab;
  centered?: boolean;
};

export function Screen({ title, subtitle, children, back, backLabel = 'Tilbake', headerEnd, progress, action, nav, centered }: Props) {
  const plainHeader = back === undefined && headerEnd === undefined;

  return (
    <main className="screen">
      <header className={plainHeader ? 'screen__header screen__header--plain' : 'screen__header'}>
        {!plainHeader && (
          <span>
            {back !== undefined && (
              <Link to={back} className="back-link">
                <Icon name="back" size={20} />
                {backLabel}
              </Link>
            )}
          </span>
        )}
        <Link to="/" className="logo-link">
          <Logo />
        </Link>
        {!plainHeader && <span className="screen__header-end">{headerEnd}</span>}
      </header>
      {progress && (
        <div
          className="screen__progress"
          role="progressbar"
          aria-label={`Steg ${progress.step} av ${progress.total}`}
          aria-valuemin={1}
          aria-valuemax={progress.total}
          aria-valuenow={progress.step}
          style={{ '--steps': progress.total } as CSSProperties}
        >
          {Array.from({ length: progress.total }, (_, i) => (
            <span key={i} data-done={i < progress.step} />
          ))}
        </div>
      )}
      <div className={centered ? 'screen__body screen__body--center' : 'screen__body'}>
        {title !== undefined && (
          <div className="screen__intro">
            <h1>{title}</h1>
            {subtitle !== undefined && <div className="screen__subtitle">{subtitle}</div>}
          </div>
        )}
        {children}
      </div>
      {action && <div className={nav ? 'screen__footer screen__footer--with-nav' : 'screen__footer'}>{action}</div>}
      {nav && <BottomNav current={nav} />}
    </main>
  );
}
