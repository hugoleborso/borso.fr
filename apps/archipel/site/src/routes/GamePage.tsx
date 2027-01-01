import { GameLoading, GameMissing, GameUnread } from '@site/components/organisms/GameLoadStates';
import { GameScreen } from '@site/components/organisms/GameScreen';
import { JoinScreen } from '@site/components/organisms/JoinScreen';
import { LobbyScreen } from '@site/components/organisms/LobbyScreen';
import { VictoryScreen } from '@site/components/organisms/VictoryScreen';
import { loadSeatToken, saveSeatToken } from '@site/lib/device-profile.store';
import { type RematchStep, selectRematchToJoin } from '@site/lib/rematch-step.core';
import { useLiveGame } from '@site/lib/live-game.hook';
import { navigateTo } from '@site/lib/navigation.store';
import { useConfig, useGame, useStartRematch } from '@site/lib/queries/game.queries';
import { useState } from 'react';
import { selectGamePageStage } from './game-page.core';

interface GamePageProps {
  readonly code: string;
}

// @FollowsBlueprint route-owning-its-live-connection
export function GamePage({ code }: GamePageProps) {
  const [token, setToken] = useState(() => loadSeatToken(code));
  const config = useConfig();
  const game = useGame(code, token);
  const keptToken = loadSeatToken(code);
  if (token === null && keptToken !== null) setToken(keptToken);
  useLiveGame(config.data?.websocketUrl ?? null, code, token);
  const [hasAnsweredInvitation, setHasAnsweredInvitation] = useState(false);
  const rematch = useStartRematch(code, token);
  const openRematch = (rematchCode: string) => {
    if (token !== null) saveSeatToken(rematchCode, token);
    navigateTo({ name: 'game', code: rematchCode });
  };
  const onRematch = (step: RematchStep) => {
    const joinCode = selectRematchToJoin(step, game.data?.rematchCode ?? null);
    if (joinCode !== null) {
      openRematch(joinCode);
      return;
    }
    rematch.mutate(undefined, { onSuccess: openRematch });
  };

  const stage = selectGamePageStage({ game, token, hasAnsweredInvitation });
  if (stage.kind === 'loading') return <GameLoading />;
  if (stage.kind === 'missing') return <GameMissing />;
  if (stage.kind === 'unread') return <GameUnread onRetry={() => void game.refetch()} />;
  const { cache } = stage;
  const joinAsGuest = () => {
    setToken(loadSeatToken(code));
    setHasAnsweredInvitation(true);
  };
  if (stage.kind === 'invitation') {
    return <JoinScreen cache={cache} onJoined={joinAsGuest} />;
  }
  if (stage.kind === 'lobby') return <LobbyScreen cache={cache} token={token} />;
  if (stage.kind === 'victory') {
    return (
      <VictoryScreen
        cache={cache}
        isRematchPending={rematch.isPending}
        hasRematchFailed={rematch.isError}
        onRematch={onRematch}
      />
    );
  }
  return <GameScreen cache={cache} token={token} />;
}
