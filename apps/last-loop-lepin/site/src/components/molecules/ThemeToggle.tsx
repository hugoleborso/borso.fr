import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { parseThemeChoice, THEME_CHOICES } from '../../theme/palette.utils';
import {
  chooseTheme,
  readServerThemeChoice,
  readThemeChoice,
  subscribeThemeChoice,
} from '../../theme/theme.store';
import { Select } from '../atoms/Select';

const LABEL_KEY_BY_CHOICE = {
  auto: 'nav.theme-auto',
  day: 'nav.theme-day',
  night: 'nav.theme-night',
} as const;

const SELECT_ID = 'theme-toggle';

// @FollowsBlueprint molecule-presentational
export function ThemeToggle() {
  const { t } = useTranslation();
  const choice = useSyncExternalStore(subscribeThemeChoice, readThemeChoice, readServerThemeChoice);
  return (
    <label className="inline-flex items-center" htmlFor={SELECT_ID}>
      <span className="sr-only">{t('nav.theme')}</span>
      <Select
        id={SELECT_ID}
        value={choice}
        options={THEME_CHOICES.map((option) => ({
          value: option,
          label: t(LABEL_KEY_BY_CHOICE[option]),
        }))}
        onSelect={(value) => {
          chooseTheme(parseThemeChoice(value));
        }}
      />
    </label>
  );
}
