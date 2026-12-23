import { useTranslation } from 'react-i18next';
import { Modal } from '@/components/atoms/Modal';
import { type ExplorerGroup, type ExplorerLevel, listSheetRows } from '@/explorer/explorer.core';
import type { Side } from '@/state/persistedState.utils';
import type { BoardThemeId } from '@/theme/boardThemes.utils';
import { ExplorerCandidateRow } from './ExplorerCandidateRow';

const GROUP_TITLE_KEY_BY_LEVEL = {
  opening: 'explore.groups.opening',
  variation: 'explore.groups.variation',
  line: 'explore.groups.line',
} as const satisfies Record<ExplorerLevel, string>;

function GroupTitle({ level }: { level: ExplorerLevel }) {
  const { t } = useTranslation();
  return (
    <h3 className="py-1 text-sm font-bold uppercase tracking-[0.06em] text-ink-muted">
      {t(GROUP_TITLE_KEY_BY_LEVEL[level])}
    </h3>
  );
}

interface ExplorerMovesSheetProps {
  title: string;
  groups: readonly ExplorerGroup[];
  plyIndex: number;
  side: Side;
  boardStyle: BoardThemeId;
  onPlay: (moveUci: string) => void;
  onClose: () => void;
}

// @FollowsBlueprint molecule-presentational
export function ExplorerMovesSheet({
  title,
  groups,
  plyIndex,
  side,
  boardStyle,
  onPlay,
  onClose,
}: ExplorerMovesSheetProps) {
  const { t } = useTranslation();
  return (
    <Modal title={title} closeLabel={t('explore.close-moves')} onClose={onClose}>
      <ul aria-label={title} className="flex flex-col">
        {listSheetRows(groups).map(({ candidate, openedLevel }) => (
          <li key={candidate.moveUci} className="not-first:has-[h3]:pt-4">
            {openedLevel === null ? null : <GroupTitle level={openedLevel} />}
            <ExplorerCandidateRow
              candidate={candidate}
              plyIndex={plyIndex}
              side={side}
              boardStyle={boardStyle}
              onPlay={onPlay}
            />
          </li>
        ))}
      </ul>
    </Modal>
  );
}
