import { useForm } from '@borso/shared/form/form';
import { useTranslation } from 'react-i18next';
import { Button, type ButtonVariant } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { GameProgressBar } from '@/components/atoms/GameProgressBar';
import type { GameImportProgress } from '@/games/game-import.types';
import { describeImportForm, type ImportAction } from '@/games/game-import-view.core';
import type { GameSite } from '@/games/played-game.types';
import { FIELD_CLASS } from '@/components/atoms/field-styles';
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
  const form = useForm({
    defaultValues: { playerName },
    onSubmit: ({ value }) => {
      onSaveName(site, value.playerName);
      onImport(site);
    },
  });
  const siteName = t(SITE_KEY_BY_SITE[site]);
  const { action, message, share, isRunning } = describeImportForm({ progress, storedCount });
  const messageKey = IMPORT_MESSAGE_KEY_BY_MESSAGE[message];
  const hasStoredGames = storedCount > 0;

  return (
    <Card>
      <form
        className="flex flex-col gap-3 py-3 shorter:gap-2 shorter:py-2"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <label className="flex flex-col gap-1 font-bold">
          {t('games.import.name', { site: siteName })}
          <form.Field name="playerName">
            {(field) => (
              <input
                className={FIELD_CLASS}
                type="text"
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="go"
                required
                disabled={isRunning}
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
                onBlur={() => onSaveName(site, field.state.value)}
              />
            )}
          </form.Field>
        </label>
        <Button
          key={isRunning ? 'stop' : 'start'}
          label={t(IMPORT_ACTION_KEY_BY_ACTION[action])}
          variant={VARIANT_BY_ACTION[action]}
          {...(isRunning ? { onActivate: () => onStop(site) } : { type: 'submit' })}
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
