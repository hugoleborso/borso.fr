import { GameLoading, GameMissing } from '@site/components/organisms/GameLoadStates';
import { GameScreen } from '@site/components/organisms/GameScreen';
import { JoinScreen } from '@site/components/organisms/JoinScreen';
import { LobbyScreen } from '@site/components/organisms/LobbyScreen';
import { VictoryScreen } from '@site/components/organisms/VictoryScreen';
import { loadSeatToken, saveSeatToken } from '@site/lib/device-profile.store';
import { type RematchStep, selectRematchToJoin } from '@site/lib/game-screen.core';
import { useLiveGame } from '@site/lib/live-game.hook';
import { isInvitationShown } from '@site/lib/lobby-screen.core';
import { navigateTo } from '@site/lib/navigation.store';
import { useConfig, useGame, useStartRematch } from '@site/lib/queries/game.queries';
import { useState } from 'react';

interface GamePageProps {
  readonly code: string;
}

// @FollowsBlueprint route-owning-its-live-connection
export function GamePage({ code }: GamePageProps) {
  const [token, setToken] = useState(() => loadSeatToken(code));
  const config = useConfig();
  const game = useGame(code, token);
  useLiveGame(config.data?.websocketUrl ?? null, code, token);
  const [isBoardShownAfterVictory, setIsBoardShownAfterVictory] = useState(false);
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

  if (game.isPending) return <GameLoading />;
  if (game.isError) return <GameMissing />;
  const cache = game.data;
  const isInvitation = isInvitationShown(token, hasAnsweredInvitation);
  const joinAsGuest = () => {
    setToken(loadSeatToken(code));
    setHasAnsweredInvitation(true);
  };
  if (cache.status === 'lobby' && isInvitation) {
    return <JoinScreen cache={cache} onJoined={joinAsGuest} />;
  }
  if (cache.status === 'lobby') return <LobbyScreen cache={cache} token={token} />;
  if (cache.status === 'finished' && !isBoardShownAfterVictory) {
    return (
      <VictoryScreen
        cache={cache}
        isRematchPending={rematch.isPending}
        hasRematchFailed={rematch.isError}
        onShowBoard={() => setIsBoardShownAfterVictory(true)}
        onRematch={onRematch}
      />
    );
  }
  return <GameScreen cache={cache} token={token} />;
}
