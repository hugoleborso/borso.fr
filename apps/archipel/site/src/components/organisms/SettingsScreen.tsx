import { GameIcon } from '@site/components/atoms/GameIcon';
import { SwitchTrack } from '@site/components/atoms/SwitchTrack';
import { ScreenHeader } from '@site/components/molecules/history/ScreenHeader';
import { useDeviceLanguage } from '@site/lib/device-language.hook';
import { LANGUAGE_NAME_KEY } from '@site/lib/device-profile.core';
import { loadProfile, saveProfile } from '@site/lib/device-profile.store';
import { clsx } from 'clsx';
import { BookOpen, Vibrate, Volume2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface SettingsScreenProps {
  readonly onBack: () => void;
  readonly onOpenAccount: () => void;
}

const GAME_ICONS_ADDRESS = 'https://game-icons.net/';
const LUCIDE_ADDRESS = 'https://lucide.dev/';

const RULE_KEYS = [
  'settings.rules.goal',
  'settings.rules.setup',
  'settings.rules.roll',
  'settings.rules.act',
  'settings.rules.seven',
  'settings.rules.points',
  'settings.rules.rush',
] as const;

const ROW =
  'pressable bg-parchment/80 rounded-panel flex min-h-12 w-full items-center gap-3 px-3 text-left';
const CARD =
  'bg-parchment rounded-panel shadow-panel border-parchment-edge flex flex-col gap-1.5 border p-1.5';

// @FollowsBlueprint organism-presentational
export function SettingsScreen({ onBack, onOpenAccount }: SettingsScreenProps) {
  const { t } = useTranslation('common');
  const { language, switchLanguage } = useDeviceLanguage();
  const [isSoundOn, setIsSoundOn] = useState(() => loadProfile().isSoundOn);
  const [isVibrating, setIsVibrating] = useState(() => loadProfile().isVibrating);
  const [areRulesOpen, setAreRulesOpen] = useState(false);
  const toggleSound = () => {
    saveProfile({ isSoundOn: !isSoundOn });
    setIsSoundOn(!isSoundOn);
  };
  const toggleVibrations = () => {
    saveProfile({ isVibrating: !isVibrating });
    setIsVibrating(!isVibrating);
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
        <div className={ROW}>
          <Volume2 aria-hidden="true" className="size-[22px]" />
          <span className="font-display flex-1">{t('settings.sound')}</span>
          <SwitchTrack isOn={isSoundOn} label={t('settings.sound')} onToggle={toggleSound} />
        </div>
        <div className={ROW}>
          <Vibrate aria-hidden="true" className="size-[22px]" />
          <span className="font-display flex-1">{t('settings.vibrations')}</span>
          <SwitchTrack
            isOn={isVibrating}
            label={t('settings.vibrations')}
            onToggle={toggleVibrations}
          />
        </div>
      </div>
      <div className={CARD}>
        <button type="button" className={ROW} onClick={onOpenAccount}>
          <GameIcon concept="ui.account" size={22} />
          <span className="font-display flex-1">{t('settings.account')}</span>
          <GameIcon concept="ui.more" size={18} />
        </button>
        <button
          type="button"
          className={ROW}
          aria-expanded={areRulesOpen}
          onClick={() => setAreRulesOpen(!areRulesOpen)}
        >
          <BookOpen aria-hidden="true" className="size-[22px]" />
          <span className="font-display flex-1">{t('settings.rules.title')}</span>
          <span className={clsx('transition-transform', { 'rotate-90': areRulesOpen })}>
            <GameIcon concept="ui.more" size={18} />
          </span>
        </button>
        {areRulesOpen ? (
          <ol className="flex list-decimal flex-col gap-1.5 py-1 pr-2 pl-8 text-sm">
            {RULE_KEYS.map((key) => (
              <li key={key}>{t(key)}</li>
            ))}
          </ol>
        ) : null}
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
