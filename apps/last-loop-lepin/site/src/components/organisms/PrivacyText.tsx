import { useTranslation } from 'react-i18next';
import { PRIVACY_SECTIONS } from './privacy-text.core';

// @FollowsBlueprint organism-presentational
export function PrivacyText() {
  const { t } = useTranslation();

  return (
    <>
      <p className="m-0 text-[15px] leading-relaxed">{t('privacy.intro')}</p>
      {PRIVACY_SECTIONS.map((section) => (
        <section key={section.titleKey} className="flex flex-col gap-2">
          <h2 className="m-0 font-mono text-[13px] font-semibold uppercase tracking-[2px]">
            {t(section.titleKey)}
          </h2>
          <ul className="m-0 flex list-disc flex-col gap-2 pl-5 text-[15px] leading-relaxed">
            {section.itemKeys.map((itemKey) => (
              <li key={itemKey} className="[overflow-wrap:anywhere]">
                {t(itemKey)}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
