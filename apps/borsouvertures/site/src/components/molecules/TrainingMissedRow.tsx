import { MiniBoard } from '@/components/atoms/MiniBoard';
import type { TextRef } from '@/training/training-card.types';
import type { MissedAnswer } from '@/training/training-machine.types';
import {
  selectAnswerText,
  selectMissedQuestion,
  selectQuestionBoard,
} from '@/training/training-view.core';
import type { BoardThemeId } from '@/theme/boardThemes.utils';

interface TrainingMissedRowProps {
  missed: MissedAnswer;
  boardStyle: BoardThemeId;
  readText: (ref: TextRef) => string;
}

// @FollowsBlueprint molecule-presentational
export function TrainingMissedRow({ missed, boardStyle, readText }: TrainingMissedRowProps) {
  const { card, step } = missed;
  const board = selectQuestionBoard(card);
  return (
    <li className="flex items-center gap-3 min-h-16 py-2 border-b border-rule last:border-b-0">
      {board === null ? null : (
        <MiniBoard fen={board.fen} boardStyleId={boardStyle} orientation={board.orientation} />
      )}
      <div className="flex flex-col min-w-0">
        <span className="text-sm leading-snug text-ink-muted">
          {selectMissedQuestion(card, step, readText)}
        </span>
        <span className="font-bold leading-snug">{selectAnswerText(card, step, readText)}</span>
      </div>
    </li>
  );
}
