/** @Feature account */

import { useTranslation } from 'react-i18next';
import { Icon, type IconName } from '../atoms/Icon';
import { Starburst } from '../atoms/Starburst';

const THEMES: readonly IconName[] = ['health', 'errands', 'money', 'sleep'];
const OUTLINE_WIDTH = 1.85;

// @FollowsBlueprint organism-presentational
export function EntrancePoster() {
  const { t } = useTranslation();
  return (
    <div className="relative h-[39.8em] with-offer:max-lg:[zoom:0.88] shrink-0 overflow-hidden text-poster-phone [--poster-burst-size:max(11.6em,5.375rem)] lg:h-auto lg:min-h-svh lg:text-poster-desktop">
      <span
        aria-hidden="true"
        className="absolute inset-x-[-4em] top-[13.6em] h-[15.8em] -rotate-4 bg-brick max-lg:landscape:top-[16.3em] max-lg:landscape:origin-left lg:top-[29em] lg:h-[31.8em]"
      />
      <h1 className="font-display uppercase">
        <span className="absolute top-[0.375em] left-[0.25em] text-[8em] leading-[1.05] whitespace-nowrap lg:top-[0.417em] lg:left-[0.333em] lg:text-[16.8em]">
          {t('wordmark.top')}
        </span>{' '}
        <span className="absolute top-[1.274em] left-[0.159em] origin-left -rotate-4 text-[11.3em] leading-[1.2] text-paper lg:top-[1.258em] lg:left-[0.217em] lg:text-[24em]">
          {t('wordmark.main')}
        </span>
      </h1>
      <span className="absolute top-[min(27em,39.5em-var(--poster-burst-size))] right-[1.4em] lg:top-auto lg:right-[4.4em] lg:bottom-[3.4em]">
        <Starburst size="poster" label={t('wordmark.dates')}>
          <span className="uppercase">{t('wordmark.month')}</span>
        </Starburst>
      </span>
      <span className="absolute top-[32.6em] left-[2em] flex gap-[1.4em] lg:top-auto lg:bottom-[6em] lg:left-[6em] lg:gap-[2.4em]">
        {THEMES.map((theme) => (
          <Icon
            key={theme}
            name={theme}
            className="size-[3.8em] lg:size-[5.2em]"
            strokeWidth={OUTLINE_WIDTH}
          />
        ))}
      </span>
    </div>
  );
}
