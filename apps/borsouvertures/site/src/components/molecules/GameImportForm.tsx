import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, type ButtonVariant } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { GameProgressBar } from '@/components/atoms/GameProgressBar';
import type { GameImportProgress } from '@/games/game-import.types';
import {
  type ImportAction,
  selectImportAction,
  selectImportMessage,
  selectImportShare,
} from '@/games/game-import-view.core';
import type { GameSite } from '@/games/played-game.types';
import {
  IMPORT_ACTION_KEY_BY_ACTION,
  IMPORT_MESSAGE_KEY_BY_MESSAGE,
  SITE_KEY_BY_SITE,
} from './game-labels.core';

const VARIANT_BY_ACTION: Record<ImportAction, ButtonVariant> = {
  import: 'primary',
  resume: 'primary',
  refresh: 'default',
  stop: 'default',
};

interface GameImportFormProps {
  site: GameSite;
  playerName: string;
  progress: GameImportProgress;
  storedCount: number;
  onSaveName: (site: GameSite, playerName: string) => void;
  onImport: (site: GameSite) => void;
  onStop: (site: GameSite) => void;
}

// @FollowsBlueprint molecule-presentational
export function GameImportForm({
  site,
  playerName,
  progress,
  storedCount,
  onSaveName,
  onImport,
  onStop,
}: GameImportFormProps) {
  const { t } = useTranslation();
  const [typedName, setTypedName] = useState(playerName);
  const siteName = t(SITE_KEY_BY_SITE[site]);
  const action = selectImportAction(progress, storedCount);
  const messageKey = IMPORT_MESSAGE_KEY_BY_MESSAGE[selectImportMessage(progress, storedCount)];
  const share = selectImportShare(progress);
  const hasStoredGames = storedCount > 0;
  const isRunning = action === 'stop';

  function runAction(): void {
    if (isRunning) {
      onStop(site);
      return;
    }
    if (typedName.trim() === '') return;
    onSaveName(site, typedName);
    onImport(site);
  }

  return (
    <Card>
      <form
        className="flex flex-col gap-3 py-3"
        onSubmit={(event) => {
          event.preventDefault();
          runAction();
        }}
      >
        <label className="flex flex-col gap-1 font-bold">
          {t('games.import.name', { site: siteName })}
          <input
            className="min-h-12 w-full px-3 py-2 rounded-control border-(length:--border-choice) border-choice-edge bg-field text-base text-ink font-normal disabled:opacity-60"
            type="text"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            disabled={isRunning}
            value={typedName}
            onChange={(event) => setTypedName(event.target.value)}
            onBlur={() => onSaveName(site, typedName)}
          />
        </label>
        <Button
          label={t(IMPORT_ACTION_KEY_BY_ACTION[action])}
          variant={VARIANT_BY_ACTION[action]}
          isDisabled={!isRunning && typedName.trim() === ''}
          onActivate={runAction}
        />
        {share === null ? null : (
          <GameProgressBar label={t('games.analysis.import-label')} share={share} />
        )}
        <div role="status" className="flex flex-col gap-1 empty:hidden">
          {hasStoredGames ? (
            <p className="font-bold tabular-nums">
              {t('games.import.stored', { count: storedCount })}
            </p>
          ) : null}
          {messageKey === null ? null : (
            <p className="leading-snug">
              {t(messageKey, {
                site: siteName,
                read: progress.readSteps,
                total: progress.totalSteps,
              })}
            </p>
          )}
        </div>
      </form>
    </Card>
  );
}
