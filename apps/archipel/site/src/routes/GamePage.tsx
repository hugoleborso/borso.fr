import { GameIcon } from '@site/components/atoms/GameIcon';
import { TableButton } from '@site/components/atoms/TableButton';
import { GameScreen } from '@site/components/organisms/GameScreen';
import { JoinScreen } from '@site/components/organisms/JoinScreen';
import { LobbyScreen } from '@site/components/organisms/LobbyScreen';
import { VictoryScreen } from '@site/components/organisms/VictoryScreen';
import { loadSeatToken, saveSeatToken } from '@site/lib/device-profile.store';
import { type RematchStep, selectRematchToJoin } from '@site/lib/game-screen.core';
import { useLiveGame } from '@site/lib/live-game.hook';
import { navigateTo } from '@site/lib/navigation.store';
import { useConfig, useGame, useStartRematch } from '@site/lib/queries/game.queries';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface GamePageProps {
  readonly code: string;
}

// @FollowsBlueprint route-owning-its-live-connection
export function GamePage({ code }: GamePageProps) {
  const { t } = useTranslation('lobby');
  const [token, setToken] = useState(() => loadSeatToken(code));
  const config = useConfig();
  const game = useGame(code, token);
  useLiveGame(config.data?.websocketUrl ?? null, code, token);
  const [isBoardShownAfterVictory, setIsBoardShownAfterVictory] = useState(false);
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

  if (game.isPending) {
    return (
      <div
        className="text-on-dark flex h-full items-center justify-center"
        role="status"
        aria-label={t('loading')}
      >
        <GameIcon concept="ui.waiting" size={40} className="animate-pulse" />
      </div>
    );
  }
  if (game.isError) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-4">
        <GameIcon concept="refusal.spot-not-legal" size={48} className="text-on-dark" />
        <p className="text-on-dark text-center text-lg">{t('missing')}</p>
        <TableButton tone="go" size="wide" onPress={() => navigateTo({ name: 'home' })}>
          <GameIcon concept="ui.home" size={22} />
          {t('home')}
        </TableButton>
      </div>
    );
  }
  const cache = game.data;
  if (cache.status === 'lobby') {
    return token === null ? (
      <JoinScreen cache={cache} onJoined={() => setToken(loadSeatToken(code))} />
    ) : (
      <LobbyScreen cache={cache} token={token} />
    );
  }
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
