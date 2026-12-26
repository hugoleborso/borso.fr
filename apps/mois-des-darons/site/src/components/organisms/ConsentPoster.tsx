/** @Feature assistants */

import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { type PosterNameFit, selectPosterNameFit } from '../atoms/poster-name.core';
import { Icon } from '../atoms/Icon';

const CLASS_BY_FIT: Readonly<Record<PosterNameFit, string>> = {
  shortest: 'text-[11.3em] lg:text-[24em]',
  short: 'text-[7.8em] lg:text-[17em]',
  medium: 'text-[5.4em] lg:text-[11.6em]',
  long: 'text-[3.9em] lg:text-[8.4em]',
  longest: 'text-[2.4em] lg:text-[5em]',
};

const OUTLINE_WIDTH = 1.6;

interface ConsentPosterProps {
  readonly clientName: string | null;
  readonly returnHost: string | null;
}

// @FollowsBlueprint organism-presentational
export function ConsentPoster({ clientName, returnHost }: ConsentPosterProps) {
  const { t } = useTranslation();
  return (
    <div className="relative h-[39.8em] shrink-0 overflow-hidden text-poster-phone lg:h-auto lg:min-h-svh lg:text-poster-desktop">
      <span
        aria-hidden="true"
        className="absolute inset-x-[-4em] top-[13.6em] h-[15.8em] -rotate-4 bg-brick max-lg:landscape:top-[16.3em] max-lg:landscape:origin-left lg:top-[29em] lg:h-[31.8em]"
      />
      <h1 className="absolute top-[0.375em] left-[0.25em] font-display text-[8em] leading-[1.05] whitespace-nowrap uppercase lg:top-[0.417em] lg:left-[0.333em] lg:text-[16.8em]">
        {t('screen.consent')}
      </h1>
      <p className="absolute top-[13.6em] right-[1.8em] left-[1.8em] flex h-[15.8em] -rotate-4 items-center text-paper max-lg:landscape:top-[16.3em] max-lg:landscape:origin-left lg:top-[29em] lg:right-[5em] lg:left-[5.2em] lg:h-[31.8em]">
        <span
          className={clsx(
            'line-clamp-2 min-w-0 font-display leading-[1.15] wrap-anywhere uppercase',
            CLASS_BY_FIT[selectPosterNameFit(clientName ?? '')],
          )}
        >
          {clientName}
        </span>
      </p>
      {clientName === null ? null : (
        <p className="absolute right-[2em] bottom-[2.4em] left-[2em] flex items-center gap-[1.2em] lg:right-[6em] lg:bottom-[6em] lg:left-[6em]">
          <Icon
            name="assistant"
            className="size-[4.4em] shrink-0 lg:size-[6em]"
            strokeWidth={OUTLINE_WIDTH}
          />
          <span className="min-w-0 truncate text-[max(1.7em,0.6875rem)] font-bold lg:text-[2.4em]">
            {returnHost}
          </span>
        </p>
      )}
    </div>
  );
}
