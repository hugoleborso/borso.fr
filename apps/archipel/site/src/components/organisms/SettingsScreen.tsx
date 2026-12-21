import { GameIcon } from '@site/components/atoms/GameIcon';
import { ScreenHeader } from '@site/components/molecules/history/ScreenHeader';
import {
  LANGUAGE_NAME_KEY,
  type Language,
  selectNextLanguage,
} from '@site/lib/device-profile.core';
import { loadProfile, saveProfile } from '@site/lib/device-profile.store';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface SettingsScreenProps {
  readonly onBack: () => void;
  readonly onOpenAccount: () => void;
}

const GAME_ICONS_ADDRESS = 'https://game-icons.net/';
const LUCIDE_ADDRESS = 'https://lucide.dev/';

const ROW =
  'pressable bg-parchment/80 rounded-card flex min-h-12 w-full items-center gap-3 px-3 text-left';
const CARD =
  'bg-parchment rounded-panel shadow-panel border-parchment-edge flex flex-col gap-1.5 border p-1.5';

// @FollowsBlueprint organism-presentational
export function SettingsScreen({ onBack, onOpenAccount }: SettingsScreenProps) {
  const { t, i18n } = useTranslation('common');
  const [language, setLanguage] = useState<Language>(() => loadProfile().language);
  const switchLanguage = () => {
    const next = selectNextLanguage(language);
    saveProfile({ language: next });
    setLanguage(next);
    void i18n.changeLanguage(next);
  };
  return (
    <div className="flex flex-col gap-2 px-2 sm:mx-auto sm:w-full sm:max-w-md">
      <ScreenHeader title={t('settings.title')} backLabel={t('settings.back')} onBack={onBack} />
      <div className={CARD}>
        <button type="button" className={ROW} onClick={switchLanguage}>
          <GameIcon concept="ui.language" size={22} />
          <span className="font-display flex-1">{t('settings.language')}</span>
          <span className="font-display text-ink-soft">{t(LANGUAGE_NAME_KEY[language])}</span>
          <GameIcon concept="ui.more" size={18} />
        </button>
        <button type="button" className={ROW} onClick={onOpenAccount}>
          <GameIcon concept="ui.account" size={22} />
          <span className="font-display flex-1">{t('settings.account')}</span>
          <GameIcon concept="ui.more" size={18} />
        </button>
      </div>
      <h2 className="font-display text-ink-soft px-1 text-sm">{t('settings.credits')}</h2>
      <div className={CARD}>
        <a className={ROW} href={GAME_ICONS_ADDRESS} target="_blank" rel="noreferrer">
          <GameIcon concept="marker.island-bonus" size={22} />
          <span className="font-display flex-1">{t('settings.gameIcons')}</span>
          <GameIcon concept="ui.more" size={18} />
        </a>
        <a className={ROW} href={LUCIDE_ADDRESS} target="_blank" rel="noreferrer">
          <GameIcon concept="ui.settings" size={22} />
          <span className="font-display flex-1">{t('settings.lucide')}</span>
          <GameIcon concept="ui.more" size={18} />
        </a>
      </div>
    </div>
  );
}
