import { useTranslation } from 'react-i18next';
import { REPLAY_GAME_KEY } from '../groups/group-keys.core';
import { describeGameMoment } from './history-format.utils';
import { MOMENT_DAY_KEY, OPEN_GAME_KEY } from './history-keys.core';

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

export function useOpenGameName(): (iso: string) => string {
  const { t, i18n } = useTranslation('history');
  const now = new Date();
  return (iso) => {
    const moment = describeGameMoment(iso, now, i18n.language);
    return t(OPEN_GAME_KEY[moment.day], { ...moment, date: moment.phraseDate });
  };
}

export function useReplayGameName(): (iso: string) => string {
  const { t, i18n } = useTranslation('groups');
  const now = new Date();
  return (iso) => {
    const moment = describeGameMoment(iso, now, i18n.language);
    return t(REPLAY_GAME_KEY[moment.day], { ...moment, date: moment.phraseDate });
  };
}
