import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { THEME_CHOICES } from '../../theme/palette.utils';
import {
  chooseTheme,
  readServerThemeChoice,
  readThemeChoice,
  subscribeThemeChoice,
} from '../../theme/theme.store';
import { SegmentedChoice } from '../atoms/SegmentedChoice';

const LABEL_KEY_BY_CHOICE = {
  auto: 'nav.theme-auto',
  day: 'nav.theme-day',
  night: 'nav.theme-night',
} as const;

// @FollowsBlueprint molecule-presentational
export function ThemeToggle() {
  const { t } = useTranslation();
  const choice = useSyncExternalStore(subscribeThemeChoice, readThemeChoice, readServerThemeChoice);
  return (
    <SegmentedChoice
      label={t('nav.theme')}
      options={THEME_CHOICES.map((option) => ({
        value: option,
        label: t(LABEL_KEY_BY_CHOICE[option]),
      }))}
      selected={choice}
      onSelect={chooseTheme}
    />
  );
}
