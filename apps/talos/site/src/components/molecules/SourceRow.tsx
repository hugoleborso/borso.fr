import type { JSX, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { composeClassName } from '../atoms/class-name.utils';
import { Icon, type IconName } from '../atoms/Icon';

export interface SourceRowProps {
  readonly icon: IconName;
  readonly children: ReactNode;
  readonly href?: string;
  readonly page?: string;
}

const ROW_CLASS_NAME = 'flex items-center gap-2 min-h-11 px-3 text-body-sm break-all';
const PLAIN_TEXT_CLASS_NAME = 'font-mono text-mono-sm text-ink-soft';
const PRESSED_CLASS_NAME = 'no-underline active:bg-sunk';

// @FollowsBlueprint molecule-presentational
export function SourceRow({ icon, children, href, page }: SourceRowProps): JSX.Element {
  const glyph = <Icon name={icon} size={18} className="shrink-0 text-ink-muted" />;
  if (page !== undefined) {
    return (
      <Link
        to={page}
        className={composeClassName(
          composeClassName(ROW_CLASS_NAME, PLAIN_TEXT_CLASS_NAME),
          PRESSED_CLASS_NAME,
        )}
      >
        {glyph}
        <span className="min-w-0 flex-1 truncate">{children}</span>
        <Icon name="chevron" size={18} className="text-ink-faint" />
      </Link>
    );
  }
  if (href === undefined) {
    return (
      <div className={composeClassName(ROW_CLASS_NAME, PLAIN_TEXT_CLASS_NAME)}>
        {glyph}
        {children}
      </div>
    );
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={composeClassName(
        composeClassName(ROW_CLASS_NAME, 'text-patina'),
        PRESSED_CLASS_NAME,
      )}
    >
      {glyph}
      {children}
    </a>
  );
}
