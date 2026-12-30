import clsx from 'clsx';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { normalizeJoinCode } from '@domain/join-code.core';
import { ChunkyButton } from '@site/components/atoms/ChunkyButton';
import { ErrorNote } from '@site/components/atoms/ErrorNote';
import { AppShell } from '@site/components/organisms/AppShell';
import { FinalScoreboard } from '@site/components/organisms/FinalScoreboard';
import { GameBoard } from '@site/components/organisms/GameBoard';
import { RoundRecap } from '@site/components/organisms/RoundRecap';
import { JoinGameForm } from '@site/components/organisms/JoinGameForm';
import { LobbyPanel } from '@site/components/organisms/LobbyPanel';
import { readRejectionCode } from '@borso/shared/http/rejection-code';
import { useGameSocket } from '@site/lib/game-socket.hook';
import { loadSeat } from '@site/lib/player-session.store';
import {
  useClaimRematchSeat,
  useConfig,
  useGame,
  useJoinGame,
  usePlaceBid,
  useRematch,
  useResolveRound,
  useStartGame,
} from '@site/lib/queries/game.queries';
import { useRoundClock } from '@site/lib/round-clock.hook';
import { isJoinable, isRoundOver, isTurnedAway } from '@site/lib/game-phase.core';

const WAIT_AFTER_REFUSAL_MS = 1_000;

function readWaitAfter(failure: Error | null): number {
  return failure === null ? 0 : WAIT_AFTER_REFUSAL_MS;
}

/**
 * @Blueprint route-owning-its-live-connection
 * @BlueprintName Route Owning Its Live Connection
 * @BlueprintUsage Use for the one screen in an application that has to stay current with what other people are doing.
 * @BlueprintDescription Opens the push channel at the level that owns the record and lets every organism below read the same cache key, so no update is threaded through props and no child knows a socket exists. The seat is read from browser storage rather than from the address, which is what lets a player close the page and come back to the same monkey; a reader with no seat is shown the join form instead of being turned away, so one address serves both the invitation and the game. The two effects here send what nobody pressed, the end of a round and the seat at the next table. Each mutation is keyed by what it is for, so a new round or a new table resets it, and its state says whether to ask. So a countdown sitting at zero asks once rather than on every tick, a refusal is asked again after a wait, and leaving the screen or the round drops the attempt that was waiting.
 */
export function GamePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { code: rawCode } = useParams();
  const joinCode = normalizeJoinCode(rawCode ?? '');

  const seat = loadSeat(joinCode);
  const token = seat?.playerToken ?? null;

  const config = useConfig();
  const gameQuery = useGame(joinCode, token);
  useGameSocket(config.data?.websocketUrl ?? null, joinCode, token);

  const game = gameQuery.data;
  const currentRound = game?.currentRound ?? null;
  const startGame = useStartGame(joinCode, token ?? '');
  const placeBid = usePlaceBid(joinCode, token ?? '', currentRound);
  const resolveRound = useResolveRound(joinCode, token ?? '', currentRound);
  const rematch = useRematch(joinCode, token ?? '');
  const claimRematchSeat = useClaimRematchSeat(joinCode, token ?? '');
  const joinGame = useJoinGame();
  const [isRecapOpen, setIsRecapOpen] = useState(false);

  const secondsRemaining = useRoundClock(
    game?.roundOpenedAt ?? null,
    game?.roundTimerSeconds ?? null,
  );

  const { mutate: closeRound, error: closingFailure } = resolveRound;
  const isRoundToClose =
    isRoundOver(secondsRemaining, game?.status ?? null) &&
    token !== null &&
    (resolveRound.isIdle || resolveRound.isError);

  // eslint-disable-next-line borso/no-use-effect -- synchronises with an external system: the round deadline passed on the wall clock and the server has to be told, which is a request rather than anything this component renders
  useEffect(() => {
    if (!isRoundToClose) return;
    const attempt = setTimeout(closeRound, readWaitAfter(closingFailure));
    return () => {
      clearTimeout(attempt);
    };
  }, [isRoundToClose, closingFailure, closeRound]);

  const rematchJoinCode = game?.rematchJoinCode ?? null;
  const { mutate: claimSeat, error: claimFailure } = claimRematchSeat;
  const isSeatToClaim =
    rematchJoinCode !== null &&
    token !== null &&
    loadSeat(rematchJoinCode) === null &&
    (claimRematchSeat.isIdle || claimRematchSeat.isError);

  // eslint-disable-next-line borso/no-use-effect -- synchronises with an external system: the rematch is announced by another phone over the socket, and this phone has to exchange its old token for the seat waiting for it before it can render the new table
  useEffect(() => {
    if (!isSeatToClaim) return;
    const attempt = setTimeout(() => {
      claimSeat(undefined, {
        onSuccess: (seated) => {
          void navigate(`/partie/${seated.game.joinCode}`);
        },
      });
    }, readWaitAfter(claimFailure));
    return () => {
      clearTimeout(attempt);
    };
  }, [isSeatToClaim, claimFailure, claimSeat, navigate]);

  const areYouSeated =
    seat !== null && game?.players.some((player) => player.id === seat.playerId) === true;
  const isHost = game?.players.find((player) => player.id === seat?.playerId)?.isHost ?? false;

  if (gameQuery.isPending) {
    return (
      <AppShell>
        <p className="py-16 text-center text-lg font-bold text-ink-soft">{t('common.loading')}</p>
      </AppShell>
    );
  }

  if (game === undefined) {
    return (
      <AppShell>
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-4">
          <ErrorNote code={readRejectionCode(gameQuery.error)} />
          <ChunkyButton
            tone="peel"
            onClick={() => {
              void gameQuery.refetch();
            }}
          >
            {t('errors.reload')}
          </ChunkyButton>
        </div>
      </AppShell>
    );
  }

  const isNewcomer = isJoinable(areYouSeated, game.status);
  const isTableClosed = isTurnedAway(game.freeSeats, joinGame.isPending);

  if (isNewcomer) {
    return (
      <AppShell>
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <h1 className="shrink-0 text-2xl font-black">
            {t('join.title', { code: game.joinCode })}
          </h1>
          {isTableClosed ? (
            <>
              <ErrorNote code="game-full" />
              <ChunkyButton
                onClick={() => {
                  void navigate('/');
                }}
              >
                {t('common.home')}
              </ChunkyButton>
            </>
          ) : (
            <>
              <ErrorNote code={readRejectionCode(joinGame.error)} />
              <JoinGameForm
                takenAvatars={game.players.map((player) => player.avatar)}
                submitting={joinGame.isPending}
                onSubmit={(values) => {
                  joinGame.mutate({ joinCode, body: values });
                }}
              />
            </>
          )}
        </div>
      </AppShell>
    );
  }

  const isWaitingInLobby = game.status === 'lobby';
  const isPlaying = game.status === 'playing';
  const isFinished = game.status === 'finished';

  return (
    <AppShell>
      <div className={clsx('flex min-h-0 flex-1 flex-col gap-2', isPlaying && 'short:gap-0')}>
        <ErrorNote code={readRejectionCode(placeBid.error ?? startGame.error ?? rematch.error)} />
        {isWaitingInLobby ? (
          <LobbyPanel
            game={game}
            isHost={isHost}
            starting={startGame.isPending}
            onStart={() => {
              startGame.mutate(undefined);
            }}
          />
        ) : null}
        {isPlaying ? (
          <GameBoard
            game={game}
            areYouSeated={areYouSeated}
            secondsRemaining={secondsRemaining}
            submitting={placeBid.isPending}
            onBid={(amount) => {
              placeBid.mutate(amount);
            }}
          />
        ) : null}
        {isFinished && isRecapOpen ? (
          <RoundRecap
            game={game}
            onClose={() => {
              setIsRecapOpen(false);
            }}
          />
        ) : null}
        {isFinished && !isRecapOpen ? (
          <FinalScoreboard
            game={game}
            areYouSeated={areYouSeated}
            playingAgain={rematch.isPending || claimRematchSeat.isPending}
            onRecap={() => {
              setIsRecapOpen(true);
            }}
            onPlayAgain={() => {
              rematch.mutate(undefined);
            }}
            onHome={() => {
              void navigate('/');
            }}
          />
        ) : null}
      </div>
    </AppShell>
  );
}
