import { useTranslation } from 'react-i18next';
import { changeLanguage } from '../../i18n/i18n';
import { selectOtherLanguage } from '../../i18n/i18n.utils';

// @FollowsBlueprint atom-plain
export function LanguageToggle() {
  const { t, i18n } = useTranslation();
  return (
    <button
      type="button"
      className="flex min-h-11 min-w-11 items-center justify-center border-0 bg-transparent p-0 font-mono text-[12px] font-semibold tracking-[1px] text-ink"
      aria-label={t('nav.language-switch')}
      onClick={() => {
        changeLanguage(selectOtherLanguage(i18n.language));
      }}
    >
      {t('nav.language-code')}
    </button>
  );
}
