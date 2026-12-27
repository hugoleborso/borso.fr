import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/atoms/Button';
import { FailureMessage } from '@/components/atoms/FailureMessage';
import { Modal } from '@/components/atoms/Modal';
import { SectionTabs } from '@/components/atoms/SectionTabs';
import { TabPanel } from '@/components/atoms/TabPanel';
import { AccountLink } from '@/components/molecules/AccountLink';
import { BoardPicker } from '@/components/molecules/BoardPicker';
import { CoachPicker } from '@/components/molecules/CoachPicker';
import { DailyGoalSelect } from '@/components/molecules/DailyGoalSelect';
import { LanguageSwitcher } from '@/components/molecules/LanguageSwitcher';
import { OpponentStrengthSelect } from '@/components/molecules/OpponentStrengthSelect';
import { PiecePicker } from '@/components/molecules/PiecePicker';
import { SettingSwitch } from '@/components/molecules/SettingSwitch';
import type { ValueByFlag } from '@/lib/componentTable.types';
import { selectAccountLinkView } from '@/lib/account-session.core';
import { useAccountSession, useSignOut } from '@/lib/queries/account.queries';
import { openScreen } from '@/navigation/navigation.store';
import { setEvaluationBarShown, setMoveSoundOn, useAppState } from '@/state/appState';
import { SignInScreen } from './SignInScreen';

type SettingsSection = 'look' | 'pieces' | 'general';

const SETTINGS_TABS_ID = 'settings';

const SETTINGS_SECTIONS = [
  'look',
  'pieces',
  'general',
] as const satisfies readonly SettingsSection[];

const SECTION_LABEL_KEY_BY_SECTION = {
  look: 'top-bar.settings-sections.look',
  pieces: 'top-bar.settings-sections.pieces',
  general: 'top-bar.settings-sections.general',
} as const satisfies Record<SettingsSection, string>;

// @FollowsBlueprint component-lookup-table
const FIRST_SECTION_BY_SIGN_IN: ValueByFlag<SettingsSection> = { true: 'general', false: 'look' };

const SECTION_CLASS =
  'flex flex-col gap-5 short:gap-2 sideways:grid sideways:grid-cols-2 sideways:gap-x-8 sideways:gap-y-3';

const GENERAL_CLASS =
  'flex flex-1 flex-col justify-between gap-1.5 sideways:grid sideways:grid-cols-2 sideways:gap-x-3 sideways:gap-y-1.5';

interface GeneralSettingsProps {
  onSignIn: () => void;
  onLeave: () => void;
}

function GeneralSettings({ onSignIn, onLeave }: GeneralSettingsProps) {
  const { t } = useTranslation();
  const { opponentStrength, isEvaluationBarShown, isMoveSoundOn } = useAppState();
  const session = useAccountSession();
  const signOut = useSignOut();
  return (
    <div className={GENERAL_CLASS}>
      <div className="flex">
        <LanguageSwitcher />
      </div>
      <DailyGoalSelect />
      <OpponentStrengthSelect strength={opponentStrength} />
      <SettingSwitch
        label={t('top-bar.evaluation-bar.label')}
        isOn={isEvaluationBarShown}
        offLabel={t('top-bar.evaluation-bar.off')}
        onLabel={t('top-bar.evaluation-bar.on')}
        onToggle={setEvaluationBarShown}
      />
      <SettingSwitch
        label={t('top-bar.move-sound.label')}
        isOn={isMoveSoundOn}
        offLabel={t('top-bar.move-sound.off')}
        onLabel={t('top-bar.move-sound.on')}
        onToggle={setMoveSoundOn}
      />
      <div className="flex flex-wrap items-center gap-3 pt-4 short:pt-3 border-t border-rule sideways:col-span-2 sideways:pt-1 sideways:border-t-0">
        <Button
          label={t('credits.link')}
          onActivate={() => {
            onLeave();
            openScreen({ kind: 'credits' });
          }}
        />
        <AccountLink
          view={selectAccountLinkView(session.data)}
          onSignIn={onSignIn}
          onSignOut={() => {
            signOut.mutate();
          }}
        />
        {signOut.isError ? <FailureMessage message={t('account.refusal.unavailable')} /> : null}
      </div>
    </div>
  );
}

interface SettingsSheetProps {
  isOpenedOnSignIn: boolean;
  onClose: () => void;
}

// @FollowsBlueprint organism-table-dispatch
export function SettingsSheet({ isOpenedOnSignIn, onClose }: SettingsSheetProps) {
  const { t } = useTranslation();
  const [shownSection, setShownSection] = useState<SettingsSection>(
    FIRST_SECTION_BY_SIGN_IN[`${isOpenedOnSignIn}`],
  );
  const [isSignInOpen, setIsSignInOpen] = useState(isOpenedOnSignIn);
  return (
    <Modal
      title={t('top-bar.settings')}
      closeLabel={t('top-bar.close-settings')}
      isWideSideways
      onClose={onClose}
    >
      <SectionTabs
        tabs={SETTINGS_SECTIONS.map((section) => ({
          id: section,
          label: t(SECTION_LABEL_KEY_BY_SECTION[section]),
        }))}
        selectedId={shownSection}
        ariaLabel={t('top-bar.settings-sections.aria-label')}
        idPrefix={SETTINGS_TABS_ID}
        onSelect={setShownSection}
      />
      <div className="flex flex-col basis-100 shorter:basis-82 shorter:[&>[role=tabpanel]]:gap-3 sideways:basis-52 [&>[role=tabpanel]]:flex-1">
        <TabPanel idPrefix={SETTINGS_TABS_ID} tabId="look" isSelected={shownSection === 'look'}>
          <div className={SECTION_CLASS}>
            <CoachPicker />
            <BoardPicker />
          </div>
        </TabPanel>
        <TabPanel idPrefix={SETTINGS_TABS_ID} tabId="pieces" isSelected={shownSection === 'pieces'}>
          <PiecePicker />
        </TabPanel>
        <TabPanel
          idPrefix={SETTINGS_TABS_ID}
          tabId="general"
          isSelected={shownSection === 'general'}
        >
          {isSignInOpen ? (
            <SignInScreen onClose={() => setIsSignInOpen(false)} />
          ) : (
            <GeneralSettings onSignIn={() => setIsSignInOpen(true)} onLeave={onClose} />
          )}
        </TabPanel>
      </div>
    </Modal>
  );
}
