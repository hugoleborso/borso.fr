import { lazy, Suspense } from 'react';
import { HomeScreen } from './HomeScreen';

const isDevelopment = import.meta.env.DEV;

const BoardPreviewPage = isDevelopment
  ? lazy(async () => {
      const preview = await import('./BoardPreviewPage');
      return { default: preview.BoardPreviewPage };
    })
  : HomeScreen;

const BOARD_PREVIEW_PARAMETER = 'board';

// @FollowsBlueprint organism-presentational
export function EntryScreen() {
  const hasPreviewParameter = new URLSearchParams(window.location.search).has(
    BOARD_PREVIEW_PARAMETER,
  );
  const isBoardPreview = isDevelopment && hasPreviewParameter;
  return isBoardPreview ? (
    <Suspense>
      <BoardPreviewPage />
    </Suspense>
  ) : (
    <HomeScreen />
  );
}
