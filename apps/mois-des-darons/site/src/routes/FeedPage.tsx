import { FeedBoard } from '../components/organisms/FeedBoard';
import { LoadFailure } from '../components/organisms/LoadFailure';
import { useCompetitionNow } from '../lib/countdown.hook';
import { openScreen } from '../lib/navigation.core';
import {
  closeInPlace,
  navigateTo,
  openInPlace,
  replaceWith,
  usePlace,
} from '../lib/navigation.store';
import { useSuccesses } from '../lib/queries/successes.queries';
import { useTasks } from '../lib/queries/tasks.queries';
import { listTaskChoices } from '../lib/task-choice.core';
import { isRefusalView, openRefusal } from './feed-page.core';
import type { ScreenPageProps } from './screen-page.types';

// @FollowsBlueprint route-list-page
export function FeedPage({ member, competition }: ScreenPageProps) {
  const { view, successId } = usePlace();
  const successes = useSuccesses();
  const now = useCompetitionNow(competition.now);
  const tasks = useTasks();

  if (successes.data === undefined) {
    return successes.isError ? <LoadFailure onRetry={() => void successes.refetch()} /> : null;
  }
  const declared = successes.data.successes;
  return (
    <FeedBoard
      member={member}
      phase={competition.phase}
      successes={declared}
      // eslint-disable-next-line borso/no-default-on-unread-data -- a task not read only leaves out the button that declares it again
      choices={listTaskChoices(tasks.data?.tasks ?? [], declared, {
        memberId: member.id,
        now,
      })}
      openedId={successId}
      isRefusing={isRefusalView(view)}
      onOpen={(openedId) => {
        openInPlace({ ...openScreen('feed'), successId: openedId });
      }}
      onRefuse={(refusedId) => {
        const openForm = successId === null ? openInPlace : replaceWith;
        openForm(openRefusal(refusedId));
      }}
      onClose={() => {
        closeInPlace(openScreen('feed'));
      }}
      onDeclareAgain={(taskId) => {
        navigateTo({ ...openScreen('declare'), taskId });
      }}
      onLeave={(screen) => {
        navigateTo(openScreen(screen));
      }}
    />
  );
}
