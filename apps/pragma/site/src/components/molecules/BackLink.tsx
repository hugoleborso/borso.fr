import type { JSX } from 'react';
import { Link } from 'react-router-dom';
import { hasExtremeName } from '../../lib/title-size.utils';
import { composeClassName } from '../atoms/class-name.utils';
import { Icon } from '../atoms/Icon';
import { useStepBackTo } from './step-back.hook';

export interface BackLinkProps {
  readonly to: string;
  readonly label: string;
  readonly isLabelShown?: boolean;
  readonly isOnTitleLine?: boolean;
}

const ON_TITLE_LINE_CLASS =
  'low-phone-with-strip:self-baseline low-phone-with-strip:min-w-0 low-phone-with-strip:max-w-max low-phone-with-strip:flex-[999_1_10rem]';

// @FollowsBlueprint molecule-presentational
export function BackLink({
  to,
  label,
  isLabelShown = true,
  isOnTitleLine = false,
}: BackLinkProps): JSX.Element {
  const stepBackToParent = useStepBackTo(to);
  return (
    <Link
      to={to}
      replace
      onClick={stepBackToParent}
      className={composeClassName(
        'inline-flex self-start items-center min-h-11 -ml-1 px-1 text-meta wrap-anywhere text-ink-soft hover:text-ink transition-colors no-underline',
        isOnTitleLine && ON_TITLE_LINE_CLASS,
      )}
    >
      <span
        title={isLabelShown ? label : undefined}
        className="inline-flex min-w-0 items-baseline gap-1.5"
      >
        <Icon name="chevL" size="sm" className="self-center" />
        <span
          className={composeClassName(
            isOnTitleLine && 'min-w-0',
            isOnTitleLine && hasExtremeName(label) && 'low-phone-with-strip:truncate',
            !isLabelShown && 'sr-only',
          )}
        >
          {label}
        </span>
      </span>
    </Link>
  );
}
