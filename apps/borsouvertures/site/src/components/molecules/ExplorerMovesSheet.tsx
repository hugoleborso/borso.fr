import { useTranslation } from 'react-i18next';
import { Modal } from '@/components/atoms/Modal';
import type { ExplorerGroup, ExplorerLevel } from '@/explorer/explorer.core';
import type { Side } from '@/state/persistedState.utils';
import type { BoardThemeId } from '@/theme/boardThemes.utils';
import { ExplorerCandidateRow } from './ExplorerCandidateRow';

const GROUP_TITLE_KEY_BY_LEVEL = {
  opening: 'explore.groups.opening',
  variation: 'explore.groups.variation',
  line: 'explore.groups.line',
} as const satisfies Record<ExplorerLevel, string>;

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
      {groups.map((group) => (
        <section key={group.level} aria-label={t(GROUP_TITLE_KEY_BY_LEVEL[group.level])}>
          <h3 className="py-1 text-sm font-bold uppercase tracking-[0.06em] text-ink-muted">
            {t(GROUP_TITLE_KEY_BY_LEVEL[group.level])}
          </h3>
          {group.candidates.map((candidate) => (
            <ExplorerCandidateRow
              key={candidate.moveUci}
              candidate={candidate}
              plyIndex={plyIndex}
              side={side}
              boardStyle={boardStyle}
              onPlay={onPlay}
            />
          ))}
        </section>
      ))}
    </Modal>
  );
}
