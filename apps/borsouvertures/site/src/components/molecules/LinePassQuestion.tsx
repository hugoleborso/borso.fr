import { useTranslation } from 'react-i18next';
import { Button } from '@/components/atoms/Button';
import { EmptySlot } from '@/components/atoms/EmptySlot';
import { PromptLine } from '@/components/atoms/PromptLine';
import { StageActions } from '@/components/atoms/StageActions';
import type { Idea } from '@/decks/deck.utils';
import type { LineMove } from '@/decks/line-moves.core';
import { formatNotation } from '@/decks/move-notation.utils';
import type { ComponentByFlag } from '@/lib/componentTable.types';
import type { LinePassMode } from '@/review/line-pass-machine.utils';
import type { TurnPrompt } from '@/review/line-pass-view.core';
import type { Side } from '@/state/persistedState.utils';
import { IdeaPanel } from './IdeaPanel';
import { describeMoveInWords } from './move-words.utils';

interface LinePassQuestionProps {
  mode: LinePassMode;
  shownMove: LineMove | null;
  opponentMove: LineMove | null;
  turnPrompt: TurnPrompt;
  onShow: () => void;
}

const LEAD_KEY_BY_TURN_PROMPT = {
  'opponent-moving': 'review.status.opponent-moving',
  'your-move': 'review.status.your-move',
  none: null,
} as const satisfies Record<TurnPrompt, string | null>;

const SIDE_KEY_BY_SIDE = {
  white: 'review.side.white',
  black: 'review.side.black',
} as const satisfies Record<Side, string>;

// @FollowsBlueprint component-lookup-table
const IDEA_BY_SHOWN: ComponentByFlag<{ idea: Idea | null }> = {
  true: IdeaPanel,
  false: EmptySlot,
};

interface ShowMoveActionProps {
  isDisabled: boolean;
  onShow: () => void;
}

function ShowMoveAction({ isDisabled, onShow }: ShowMoveActionProps) {
  const { t } = useTranslation();
  return (
    <StageActions>
      <Button label={t('review.show')} isDisabled={isDisabled} onActivate={onShow} />
    </StageActions>
  );
}

const ACTION_BY_MODE = {
  guided: EmptySlot,
  memory: ShowMoveAction,
} as const;

// @FollowsBlueprint molecule-presentational
export function LinePassQuestion({
  mode,
  shownMove,
  opponentMove,
  turnPrompt,
  onShow,
}: LinePassQuestionProps) {
  const { t, i18n } = useTranslation();
  const IdeaSlot = IDEA_BY_SHOWN[`${shownMove !== null}`];
  const Action = ACTION_BY_MODE[mode];
  const leadKey = LEAD_KEY_BY_TURN_PROMPT[turnPrompt];
  const isAsking = turnPrompt === 'your-move';
  const context =
    opponentMove === null
      ? t('review.first-move')
      : t('review.opponent-played', {
          side: t(SIDE_KEY_BY_SIDE[opponentMove.mover]),
          move: formatNotation(opponentMove.notation, i18n.language),
        });
  return (
    <>
      <div role="status" aria-live="polite">
        {shownMove === null ? (
          <PromptLine
            lead={leadKey === null ? '' : t(leadKey)}
            detail={isAsking ? context : ''}
            leadFont="text"
          />
        ) : (
          <PromptLine
            lead={formatNotation(shownMove.notation, i18n.language)}
            detail={describeMoveInWords(t, shownMove)}
            leadFont="notation"
          />
        )}
      </div>
      <IdeaSlot idea={shownMove?.idea ?? null} />
      <Action isDisabled={!isAsking} onShow={onShow} />
    </>
  );
}
