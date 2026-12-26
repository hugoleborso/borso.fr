import type { PlayerColour } from '@domain/game-settings.types';
import { CloudOff, Smartphone, UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ColourSwatch } from '@site/components/atoms/account/ColourSwatch';

interface PlayerBadgeProps {
  readonly nickname: string;
  readonly colour: PlayerColour | null;
  readonly isGuest: boolean;
}

// @FollowsBlueprint molecule-presentational
export function PlayerBadge({ nickname, colour, isGuest }: PlayerBadgeProps) {
  const { t } = useTranslation('account');

  return (
    <div className="flex items-center gap-3 text-left">
      <ColourSwatch colour={colour ?? 'none'} size="large">
        <UserRound aria-hidden="true" className="text-ink size-7" />
      </ColourSwatch>
      <span className="flex min-w-0 flex-col">
        <span className="text-lg short:leading-6 wrap-anywhere">{nickname}</span>
        {isGuest ? (
          <span className="text-ink-soft text-label short:leading-4 flex items-center gap-1">
            <Smartphone aria-hidden="true" className="size-4" />
            <CloudOff aria-hidden="true" className="size-4" />
            {t('guest.label')}
          </span>
        ) : null}
      </span>
    </div>
  );
}
