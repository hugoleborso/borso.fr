import { useTranslation } from 'react-i18next';
import { EmptySlot } from '@/components/atoms/EmptySlot';
import { Icon } from '@/components/atoms/Icon';
import { MiniBoard } from '@/components/atoms/MiniBoard';
import type { BuiltDeckLine } from '@/decks/deck.utils';
import { formatLineName } from '@/decks/move-notation.utils';
import type { ComponentByFlag } from '@/lib/componentTable.types';
import { buildLineEndFen } from '@/openings/previews.utils';
import type { Side } from '@/state/persistedState.utils';
import type { BoardThemeId } from '@/theme/boardThemes.utils';

interface DeckLineRowProps {
  line: BuiltDeckLine;
  side: Side;
  boardStyle: BoardThemeId;
  isLearned: boolean;
  onOpen: (lineName: string) => void;
}

function LearnedLineMark() {
  const { t } = useTranslation();
  return (
    <span className="relative shrink-0 text-accent">
      <Icon name="check" />
      <span className="sr-only">{t('decks.learned')}</span>
    </span>
  );
}

// @FollowsBlueprint component-lookup-table
const MARK_BY_LEARNED: ComponentByFlag<Record<string, never>> = {
  true: LearnedLineMark,
  false: EmptySlot,
};

// @FollowsBlueprint molecule-presentational
export function DeckLineRow({ line, side, boardStyle, isLearned, onOpen }: DeckLineRowProps) {
  const { i18n } = useTranslation();
  const LearnedMark = MARK_BY_LEARNED[`${isLearned}`];
  return (
    <button
      type="button"
      className="flex items-center gap-3 w-full min-h-16 py-2 border-b border-rule font-bold leading-snug text-left hover:bg-surface"
      onClick={() => onOpen(line.name)}
    >
      <MiniBoard
        fen={buildLineEndFen(line.movesSan)}
        boardStyleId={boardStyle}
        orientation={side}
      />
      <span className="flex-auto min-w-0 wrap-anywhere text-balance">
        {formatLineName(line.name, i18n.language)}
      </span>
      <LearnedMark />
      <Icon name="chevron-right" />
    </button>
  );
}
