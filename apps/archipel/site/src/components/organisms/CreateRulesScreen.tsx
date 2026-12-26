import { POINT_TARGET_BOUNDS, RUSH_CLOCK_BOUNDS } from '@domain/game-settings.types';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { PageShell } from '@site/components/atoms/PageShell';
import { SwitchTrack } from '@site/components/atoms/SwitchTrack';
import { TableButton } from '@site/components/atoms/TableButton';
import { TableCard } from '@site/components/atoms/TableCard';
import { ScreenHeader } from '@site/components/molecules/ScreenHeader';
import { SegmentedChoice } from '@site/components/molecules/SegmentedChoice';
import { SettingRow } from '@site/components/molecules/SettingRow';
import { Stepper } from '@site/components/molecules/Stepper';
import {
  changeSettings,
  stepPointTarget,
  stepRushClock,
  stepTurnTimer,
  toggleExpansion,
  TURN_TIMER_CHOICES,
} from '@site/lib/game-draft.core';
import { updateDraft, useGameDraft } from '@site/lib/game-draft.store';
import { goBack, navigateTo } from '@site/lib/navigation.store';
import type { LobbySettings } from '@site/lib/api.client';
import { useTranslation } from 'react-i18next';
import { StepDots } from '@site/components/atoms/StepDots';

function change(next: (current: LobbySettings) => LobbySettings): void {
  updateDraft((draft) => changeSettings(draft, next(draft.settings)));
}

// @FollowsBlueprint organism-form-of-closed-choices
export function CreateRulesScreen() {
  const { t } = useTranslation('lobby');
  const { settings } = useGameDraft();
  const isRush = settings.mode === 'rush';
  const turnTimerIndex = TURN_TIMER_CHOICES.findIndex(
    (choice) => choice === settings.turnTimerSeconds,
  );

  return (
    <PageShell isScrollable canTighten>
      <ScreenHeader
        title={t('rules.title')}
        backLabel={t('back')}
        onBack={() => goBack({ name: 'home' })}
        aside={<StepDots count={2} current={0} />}
      />
      <div className="flex flex-1 flex-col gap-[5px] short:gap-[3px]">
        <h2 className="text-ink-soft text-label short:leading-4">{t('rules.mode')}</h2>
        <SegmentedChoice
          label={t('rules.mode')}
          chosen={settings.mode}
          onChoose={(mode) => change((current) => ({ ...current, mode }))}
          options={[
            { value: 'classic', label: t('mode.classic'), concept: 'ui.mode-classic' },
            { value: 'rush', label: t('mode.rush'), concept: 'ui.mode-rush' },
          ]}
        />
        <h2 className="text-ink-soft text-label short:leading-4">{t('rules.expansions')}</h2>
        <TableCard layout="rows">
          <SettingRow concept="ui.expansion-sea" label={t('expansion.sea')}>
            <SwitchTrack
              isOn={settings.expansions.includes('sea')}
              label={t('expansion.sea')}
              onToggle={() => change((current) => toggleExpansion(current, 'sea'))}
            />
          </SettingRow>
          <SettingRow concept="ui.expansion-cities" label={t('expansion.cities')}>
            <SwitchTrack
              isOn={settings.expansions.includes('cities')}
              label={t('expansion.cities')}
              onToggle={() => change((current) => toggleExpansion(current, 'cities'))}
            />
          </SettingRow>
        </TableCard>
        <TableCard layout="rows">
          <SettingRow concept="ui.dice-random" label={t('rules.dice')}>
            <SegmentedChoice
              label={t('rules.dice')}
              chosen={settings.dice}
              isIconOnly
              onChoose={(dice) => change((current) => ({ ...current, dice }))}
              options={[
                { value: 'random', label: t('dice.random'), concept: 'ui.dice-random' },
                { value: 'balanced', label: t('dice.balanced'), concept: 'ui.dice-balanced' },
              ]}
            />
          </SettingRow>
          <SettingRow concept="ui.point-target" label={t('rules.points')}>
            <Stepper
              value={String(settings.pointTarget)}
              decreaseLabel={t('rules.fewerPoints')}
              increaseLabel={t('rules.morePoints')}
              onDecrease={() => change((current) => stepPointTarget(current, -1))}
              onIncrease={() => change((current) => stepPointTarget(current, 1))}
              canDecrease={settings.pointTarget > POINT_TARGET_BOUNDS.minimum}
              canIncrease={settings.pointTarget < POINT_TARGET_BOUNDS.maximum}
            />
          </SettingRow>
          <SettingRow concept="marker.blocker" label={t('rules.friendlyBlocker')}>
            <SwitchTrack
              isOn={settings.friendlyBlocker}
              label={t('rules.friendlyBlocker')}
              onToggle={() =>
                change((current) => ({ ...current, friendlyBlocker: !current.friendlyBlocker }))
              }
            />
          </SettingRow>
          <SettingRow concept="ui.map-generated" label={t('rules.generatedMap')}>
            <SwitchTrack
              isOn={settings.mapLayout === 'generated'}
              label={t('rules.generatedMap')}
              onToggle={() =>
                change((current) => ({
                  ...current,
                  mapLayout: current.mapLayout === 'generated' ? 'standard' : 'generated',
                }))
              }
            />
          </SettingRow>
          {isRush ? (
            <SettingRow concept="ui.mode-rush" label={t('rules.rushClock')}>
              <Stepper
                value={t('seconds', { count: settings.rushClockSeconds })}
                decreaseLabel={t('rules.shorter')}
                increaseLabel={t('rules.longer')}
                onDecrease={() => change((current) => stepRushClock(current, -1))}
                onIncrease={() => change((current) => stepRushClock(current, 1))}
                canDecrease={settings.rushClockSeconds > RUSH_CLOCK_BOUNDS.minimum}
                canIncrease={settings.rushClockSeconds < RUSH_CLOCK_BOUNDS.maximum}
              />
            </SettingRow>
          ) : (
            <SettingRow concept="ui.turn-timer" label={t('rules.turnTimer')}>
              <Stepper
                value={
                  settings.turnTimerSeconds === null
                    ? t('rules.noTimer')
                    : t('seconds', { count: settings.turnTimerSeconds })
                }
                isWord={settings.turnTimerSeconds === null}
                decreaseLabel={t('rules.shorter')}
                increaseLabel={t('rules.longer')}
                onDecrease={() => change((current) => stepTurnTimer(current, -1))}
                onIncrease={() => change((current) => stepTurnTimer(current, 1))}
                canDecrease={turnTimerIndex > 0}
                canIncrease={turnTimerIndex < TURN_TIMER_CHOICES.length - 1}
              />
            </SettingRow>
          )}
        </TableCard>
      </div>
      <TableButton
        tone="primary"
        size="action"
        onPress={() => navigateTo({ name: 'create-seats' })}
      >
        <GameIcon concept="ui.next" size={22} />
        {t('rules.next')}
      </TableButton>
    </PageShell>
  );
}
