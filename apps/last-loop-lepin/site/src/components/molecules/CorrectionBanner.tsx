import { useTranslation } from 'react-i18next';
import { useSyncExternalStore } from 'react';
import { getCurrentTime, readServerTime, subscribeClock } from '../../clock-store';
import { formatHourMinute } from '../../lib/formatters.utils';
import { listPresent } from '../../lib/optional.utils';
import { Show } from '../atoms/Show';
import { isCorrectionBannerVisible } from './correction-banner.utils';

interface CorrectionBannerProps {
  readonly correctedAt: Date | null;
}

/**
 * @Blueprint molecule-clock-subscriber
 * @BlueprintName Molecule Reading The Shared Clock
 * @BlueprintUsage Use for a component whose display has to advance with wall clock time rather than with a data refetch.
 * @BlueprintDescription Reads the shared clock through `useSyncExternalStore(subscribeClock, getCurrentTime, readServerTime)`, with all three arguments module level constants from `clock-store.ts` so a new function identity never resubscribes on a render. The tick is a number, and whether the banner shows comes from `isCorrectionBannerVisible`, a pure covered predicate, so the component holds no timer and no effect.
 */
export function CorrectionBanner({ correctedAt }: CorrectionBannerProps) {
  const { t } = useTranslation();
  const nowMs = useSyncExternalStore(subscribeClock, getCurrentTime, readServerTime);
  return (
    <>
      {listPresent(correctedAt).map((correctionTime) => (
        <Show
          key={correctionTime.getTime()}
          when={isCorrectionBannerVisible(correctionTime, nowMs)}
        >
          <div
            className="px-5 py-3 text-center font-mono text-[12px] bg-warn/20 text-warn border-b border-warn/40"
            role="status"
          >
            {t('correction-banner.message', { time: formatHourMinute(correctionTime) })}
          </div>
        </Show>
      ))}
    </>
  );
}
