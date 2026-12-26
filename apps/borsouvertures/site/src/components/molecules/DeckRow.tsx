import { useTranslation } from 'react-i18next';
import { MiniBoard } from '@/components/atoms/MiniBoard';
import { SelectorCard } from '@/components/atoms/SelectorCard';
import { hasMovesToPlay } from '@/decks/card.core';
import type { BuiltDeck } from '@/decks/deck.utils';
import { selectDeckName } from '@/decks/idea.utils';
import { buildDeckPreviewFen } from '@/openings/previews.utils';
import type { DeckProgress } from '@/review/daily-plan.core';
import type { DeckShare, RecallShareKind } from '@/review/retention.core';
import type { Side } from '@/state/persistedState.utils';
import type { BoardThemeId } from '@/theme/boardThemes.utils';

const SIDE_KEY_BY_SIDE = {
  white: 'review.side.white',
  black: 'review.side.black',
} as const satisfies Record<Side, string>;

const RETENTION_KEY_BY_KIND = {
  measured: 'decks.retention.measured',
  empty: null,
} as const satisfies Record<RecallShareKind, string | null>;

interface DeckRowProps {
  deck: BuiltDeck;
  progress: DeckProgress;
  retention: DeckShare;
  boardStyle: BoardThemeId;
  onOpen: (deckId: string) => void;
}

// @FollowsBlueprint molecule-presentational
export function DeckRow({ deck, progress, retention, boardStyle, onOpen }: DeckRowProps) {
  const { t, i18n } = useTranslation();
  const name = selectDeckName(
    i18n.getResource(i18n.language, 'translation', deck.nameKey),
    deck.nameKey,
  );
  const side = t(SIDE_KEY_BY_SIDE[deck.side]);
  const countsKey = hasMovesToPlay(deck) ? 'decks.row-counts' : 'decks.counts';
  const meta =
    progress.lines.length === 0
      ? t(countsKey, {
          side,
          cards: progress.cardIds.length,
          due: progress.dueCardIds.length,
          count: progress.newCardIds.length,
        })
      : t('decks.row-learned', {
          side,
          learned: progress.learnedLineCount,
          count: progress.lines.length,
        });
  const retentionKey = RETENTION_KEY_BY_KIND[retention.kind];
  return (
    <SelectorCard
      label={name}
      meta={meta}
      detail={retentionKey === null ? undefined : t(retentionKey, { percent: retention.percent })}
      board={
        <MiniBoard
          fen={buildDeckPreviewFen(deck.lines)}
          boardStyleId={boardStyle}
          orientation={deck.side}
        />
      }
      isActive={false}
      onSelect={() => onOpen(deck.id)}
    />
  );
}
