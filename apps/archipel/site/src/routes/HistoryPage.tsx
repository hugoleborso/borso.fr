import { GameSummaryScreen } from '@site/components/organisms/history/GameSummaryScreen';
import { HistoryScreen } from '@site/components/organisms/history/HistoryScreen';
import { StatisticsScreen } from '@site/components/organisms/history/StatisticsScreen';
import { ReplayScreen } from '@site/components/organisms/replay/ReplayScreen';
import { goBack, navigateTo } from '@site/lib/navigation.store';

export type HistoryPageView =
  | { readonly name: 'history' }
  | { readonly name: 'game-summary'; readonly code: string }
  | { readonly name: 'statistics'; readonly code: string }
  | { readonly name: 'replay'; readonly code: string };

interface HistoryPageProps {
  readonly view: HistoryPageView;
}

// @FollowsBlueprint route-one-screen-at-a-time
export function HistoryPage({ view }: HistoryPageProps) {
  if (view.name === 'history') {
    return (
      <HistoryScreen
        onBack={() => goBack({ name: 'home' })}
        onOpenSummary={(code) => navigateTo({ name: 'game-summary', code })}
        onOpenGame={(code) => navigateTo({ name: 'game', code })}
      />
    );
  }
  const { code } = view;
  const backToSummary = () => goBack({ name: 'game-summary', code });
  if (view.name === 'statistics') return <StatisticsScreen code={code} onBack={backToSummary} />;
  if (view.name === 'replay') return <ReplayScreen code={code} onBack={backToSummary} />;
  return (
    <GameSummaryScreen
      code={code}
      onBack={() => goBack({ name: 'history' })}
      onOpenStatistics={() => navigateTo({ name: 'statistics', code })}
      onOpenReplay={() => navigateTo({ name: 'replay', code })}
      onOpenGroup={(groupId) => navigateTo({ name: 'group', groupId })}
    />
  );
}
