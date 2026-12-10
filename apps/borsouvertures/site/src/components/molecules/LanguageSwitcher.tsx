import { useTranslation } from 'react-i18next';
import { ToggleSlider } from '@/components/atoms/ToggleSlider';
import { readLanguageFamily, type SupportedLanguage } from '@/i18n/i18n.utils';
import { writeSavedLanguage } from '@/i18n/locale-storage.utils';
import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';

// @FollowsBlueprint component-lookup-table
const LANGUAGE_BY_IS_FRENCH: Record<`${boolean}`, SupportedLanguage> = {
  true: 'fr',
  false: 'en',
};

// @FollowsBlueprint molecule-presentational
export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  const isFrenchActive = readLanguageFamily(i18n.language) === 'fr';

  function selectLanguage(isFrenchChosen: boolean): void {
    const language = LANGUAGE_BY_IS_FRENCH[`${isFrenchChosen}`];
    void i18n.changeLanguage(language);
    writeSavedLanguage(deviceStorage, language);
  }

  return (
    <ToggleSlider
      isOn={isFrenchActive}
      onToggle={selectLanguage}
      leftLabel={t('top-bar.language.english')}
      rightLabel={t('top-bar.language.french')}
      ariaLabel={t('top-bar.language.aria-label')}
    />
  );
}
