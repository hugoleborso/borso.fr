import { useTranslation } from 'react-i18next';
import { formatMoveNotation } from '@/decks/card.core';
import { type ExplorerCandidate, selectShownNames } from '@/explorer/explorer.core';

interface ExplorerMoveRowProps {
  candidate: ExplorerCandidate;
  plyIndex: number;
  onPlay: (moveUci: string) => void;
}

// @FollowsBlueprint atom-plain
export function ExplorerMoveRow({ candidate, plyIndex, onPlay }: ExplorerMoveRowProps) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      className="flex items-center gap-3 w-full min-h-11 border-b border-rule last:border-b-0 text-left hover:bg-surface"
      onClick={() => onPlay(candidate.moveUci)}
    >
      <span className="shrink-0 min-w-18 font-mono font-bold">
        {formatMoveNotation(plyIndex, candidate.moveSan)}
      </span>
      <span className="flex-1 min-w-0 truncate">{selectShownNames(candidate).shown[0]}</span>
      <span className="shrink-0 text-sm text-ink-muted tabular-nums">
        {t('explore.line-count', { count: candidate.lineCount })}
      </span>
    </button>
  );
}
