import { WhenRead } from '../molecules/WhenRead';
import type { LiveAction } from './live-failure.core';
import type { LiveFeedEntry } from './live-feed.core';
import { LiveFeed } from './LiveFeed';
import { PushAlertToggle } from './PushAlertToggle';

interface RaceFeedPanelProps {
  readonly entries: readonly LiveFeedEntry[];
  readonly followedSlugs: ReadonlySet<string>;
  readonly isRead: boolean;
  readonly latestAction: LiveAction;
  readonly onAttempt: (action: LiveAction) => void;
}

// @FollowsBlueprint organism-presentational
export function RaceFeedPanel({
  entries,
  followedSlugs,
  isRead,
  latestAction,
  onAttempt,
}: RaceFeedPanelProps) {
  return (
    <>
      <div className="shrink-0 border-2 border-ink bg-forest p-3 text-paper">
        <PushAlertToggle
          scope="my-registration"
          isLatestAction={latestAction === 'feed-alert'}
          onAttempt={() => {
            onAttempt('feed-alert');
          }}
        />
      </div>
      <WhenRead isRead={isRead}>
        <LiveFeed entries={entries} followedSlugs={followedSlugs} />
      </WhenRead>
    </>
  );
}
