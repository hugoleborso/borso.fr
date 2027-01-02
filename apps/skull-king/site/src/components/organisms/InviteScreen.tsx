import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { selectPlayerEdit } from '@site/lib/game-edits.core';
import type { GameView } from '@site/lib/game-view.core';
import { canClaimSeat } from '@site/lib/my-games.core';
import { useClaimSeat, useMe } from '@site/lib/queries/account.queries';
import { useChangePlayer, useWriteRefusal } from '@site/lib/queries/game.queries';
import { readRejectionCode } from '@site/lib/rejection-code.core';
import { saveLastPirate } from '@site/lib/roster.store';
import { Button } from '../atoms/Button';
import { ErrorNote } from '../atoms/ErrorNote';
import { Glyph } from '../atoms/Glyph';
import { ScrollList } from '../atoms/ScrollList';
import { RosterMark } from '../molecules/RosterMark';
import { ShareButton } from '../molecules/ShareButton';
import { PirateSheet } from './PirateSheet';

export interface InviteScreenProps {
  readonly game: GameView;
  readonly onPlay: () => void;
}

// @FollowsBlueprint organism-query-owning
export function InviteScreen({ game, onPlay }: InviteScreenProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const changePlayer = useChangePlayer(game.joinCode);
  const claimSeat = useClaimSeat(game.joinCode);
  const refusal = useWriteRefusal(game.joinCode);
  const accountId = useMe().data?.id ?? null;
  const isClaimable = canClaimSeat(game, accountId);
  const [editedId, setEditedId] = useState<string | null>(null);
  const edited = game.players.find((player) => player.id === editedId);
  const refusalCode = readRejectionCode(refusal.failure);

  return (
    <div className="mx-auto flex h-svh w-full max-w-lg flex-col gap-7 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-6">
      <Button
        variant="quiet"
        aria-label={t('common.back')}
        onClick={() => {
          void navigate('/');
        }}
      >
        <Glyph name="back" />
      </Button>

      <section className="flex items-center justify-center gap-3">
        <span
          aria-label={t('invite.code', { code: game.joinCode })}
          className="font-sans -mr-[0.15em] text-[min(3.75rem,calc((100vw-5.75rem)/4.85))] font-black leading-none tracking-[0.15em]"
        >
          {game.joinCode}
        </span>
        <ShareButton joinCode={game.joinCode} variant="tile" />
      </section>

      <ScrollList className="-m-1.25 grid grid-cols-4 content-start gap-x-2 gap-y-4 p-1.25">
        {game.players.map((player) => (
          <RosterMark
            key={player.id}
            player={player}
            isSeated
            label={t('home.editPlayer', { name: player.name })}
            onPress={() => {
              refusal.forget();
              setEditedId(player.id);
            }}
          />
        ))}
      </ScrollList>

      <div className="mt-auto flex flex-col gap-4">
        <ErrorNote
          code={refusalCode ?? readRejectionCode(claimSeat.error)}
          refused={refusal.refused}
        />
        <Button variant="primary" className="w-full" onClick={onPlay}>
          <Glyph name="play" />
          {t('common.round', { number: game.currentRound })}
        </Button>
      </div>

      {edited === undefined ? null : (
        <PirateSheet
          key={edited.id}
          player={edited}
          notice={
            refusalCode === null ? null : <ErrorNote code={refusalCode} refused={refusal.refused} />
          }
          onChange={(next, seen, onSettled) => {
            saveLastPirate(next.avatar);
            const edit = selectPlayerEdit(seen, next);
            if (edit === null) {
              onSettled();
              return;
            }
            changePlayer.mutateAsync({ playerId: edited.id, edit }).then(onSettled, onSettled);
          }}
          onRemove={null}
          onClaim={
            isClaimable && accountId !== null
              ? () => {
                  claimSeat.mutate({ playerId: edited.id, accountId });
                }
              : null
          }
          onClose={() => {
            setEditedId(null);
          }}
        />
      )}
    </div>
  );
}
