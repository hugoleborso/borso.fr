import { useTranslation } from 'react-i18next';
import { describeGameMoment } from './history-format.utils';
import { MOMENT_DAY_KEY } from './history-keys.core';

// @FollowsBlueprint hook-stateless-callback
export function useMomentLabel(): (iso: string) => string {
  const { t, i18n } = useTranslation('history');
  const now = new Date();
  return (iso) => {
    const moment = describeGameMoment(iso, now, i18n.language);
    if (moment.day === 'earlier') return moment.date;
    return t(MOMENT_DAY_KEY[moment.day], { hours: moment.hours, minutes: moment.minutes });
  };
}
