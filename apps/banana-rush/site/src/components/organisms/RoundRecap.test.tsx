// @vitest-environment jsdom
import { switchLocale } from '@site/i18n/i18n.setup';
import { gameKeys } from '@site/lib/queries/game.queries';
import { GAME } from '@site/screen-room.test-utils';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { RoundRecap } from './RoundRecap';

function drawRecap(rounds: readonly object[] | undefined): string {
  const queryClient = new QueryClient();
  if (rounds !== undefined) queryClient.setQueryData(gameKeys.rounds(GAME.joinCode), rounds);
  return renderToStaticMarkup(
    <QueryClientProvider client={queryClient}>
      <RoundRecap game={GAME} onClose={vi.fn()} />
    </QueryClientProvider>,
  );
}

// @FollowsBlueprint test-component-render
describe('RoundRecap', () => {
  beforeAll(async () => {
    await switchLocale('fr');
  });

  it('says that the rounds are loading until they are read, and only then that none was played', () => {
    expect(drawRecap(undefined)).toContain('Ça charge…');
    expect(drawRecap(undefined)).not.toContain('Aucun tour');
    expect(drawRecap([])).toContain('Aucun tour');
  });
});
