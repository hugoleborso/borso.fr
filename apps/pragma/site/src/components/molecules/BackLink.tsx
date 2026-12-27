import type { JSX } from 'react';
import { Link } from 'react-router-dom';
import { hasExtremeName } from '../../lib/title-size.utils';
import { composeClassName } from '../atoms/class-name.utils';
import { Icon } from '../atoms/Icon';
import { useStepBackTo } from './step-back.hook';

export interface BackLinkProps {
  readonly to: string;
  readonly label: string;
  readonly place?: 'page' | 'stage' | 'titleLine' | 'besideCover';
}

const CLASS_BY_PLACE = {
  page: 'relative z-1 -ml-1 px-1 text-ink-soft hover:text-ink',
  stage: 'w-11 justify-center text-stage-ink',
  titleLine:
    '-ml-1 px-1 text-ink-soft hover:text-ink low-phone-with-strip:self-baseline low-phone-with-strip:min-w-0 low-phone-with-strip:max-w-max low-phone-with-strip:flex-[999_1_10rem]',
  besideCover:
    '-ml-1 px-1 text-ink-soft hover:text-ink low-phone-with-strip:-ml-4 low-phone-with-strip:pl-5.5 low-phone-with-strip:flex-[0_0_2.75rem] low-phone-with-strip:self-center low-phone-with-strip:overflow-hidden low-phone-with-strip:whitespace-pre',
} as const;

// @FollowsBlueprint molecule-presentational
export function BackLink({ to, label, place = 'page' }: BackLinkProps): JSX.Element {
  const stepBackToParent = useStepBackTo(to);
  return (
    <Link
      to={to}
      replace
      onClick={stepBackToParent}
      className={composeClassName(
        'inline-flex self-start items-center min-h-11 text-meta wrap-anywhere transition-colors no-underline',
        CLASS_BY_PLACE[place],
      )}
    >
      <span
        title={place === 'stage' ? undefined : label}
        className="inline-flex min-w-0 items-baseline gap-1.5"
      >
        <Icon name="chevL" size="sm" className="self-center" />
        <span
          className={composeClassName(
            place === 'titleLine' && 'min-w-0',
            hasExtremeName(label) && 'line-clamp-1',
            place === 'titleLine' && hasExtremeName(label) && 'low-phone-with-strip:truncate',
            place === 'stage' && 'sr-only',
          )}
        >
          {label}
        </span>
      </span>
    </Link>
  );
}
