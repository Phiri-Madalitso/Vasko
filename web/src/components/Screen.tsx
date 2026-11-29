import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Logo } from './Logo';

type Props = {
  title: string;
  children?: ReactNode;
  /** Where "Tilbake" goes. Installed PWAs have no browser back button. */
  back?: string;
  /** The one primary action, pinned to the bottom (vasko-design: one primary action per screen). */
  action?: ReactNode;
};

export function Screen({ title, children, back, action }: Props) {
  return (
    <main className="screen">
      <header className="screen__header">
        <Link to="/" className="logo-link">
          <Logo />
        </Link>
        {back && (
          <Link to={back} className="link">
            Tilbake
          </Link>
        )}
      </header>
      <div className="screen__body">
        <h1>{title}</h1>
        {children}
      </div>
      {action}
    </main>
  );
}
