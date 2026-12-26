import { useTranslation } from 'react-i18next';
import { DisplayTitle } from '@/components/atoms/DisplayTitle';
import { TrainingChoiceButton } from '@/components/atoms/TrainingChoiceButton';
import { formatNotation } from '@/decks/move-notation.utils';
import type { ComponentByFlag } from '@/lib/componentTable.types';
import {
  isAnswerShown,
  listNameChoices,
  type ReviewStatus,
  selectOpeningName,
} from '@/review/review-machine.utils';
import type { CardBodyProps } from './card-body.types';

const STATUS_KEY_BY_STATUS = {
  'opponent-moving': 'cards.name.status.asking',
  'your-move': 'cards.name.status.asking',
  recalled: 'cards.name.status.recalled',
  missed: 'cards.name.status.missed',
} as const satisfies Record<ReviewStatus, string>;

function AskedNames({ reviewCard, onChooseName }: CardBodyProps) {
  const { t } = useTranslation();
  return (
    <>
      <p className="text-lg font-bold leading-6">{t('cards.name.question')}</p>
      <div
        role="group"
        aria-label={t('cards.name.choices')}
        className="grid flex-1 grid-cols-2 auto-rows-fr gap-2 min-h-0 max-h-52 mb-1.5"
      >
        {listNameChoices(reviewCard).map((openingName) => (
          <TrainingChoiceButton
            key={openingName}
            label={openingName}
            tone="open"
            onChoose={() => onChooseName(openingName)}
          />
        ))}
      </div>
    </>
  );
}

function AnsweredName({ reviewCard, status }: CardBodyProps) {
  const { t, i18n } = useTranslation();
  const openingName = selectOpeningName(reviewCard);
  const moves = formatNotation(reviewCard.bookMoveNotation, i18n.language);
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-1">
      <DisplayTitle text={openingName} size="section" />
      <p className="font-mono font-bold leading-snug line-clamp-2">{moves}</p>
      <p className="sr-only">{t(STATUS_KEY_BY_STATUS[status], { name: openingName, moves })}</p>
    </div>
  );
}

// @FollowsBlueprint component-lookup-table
const NAMES_BY_ANSWERED: ComponentByFlag<CardBodyProps> = {
  true: AnsweredName,
  false: AskedNames,
};

// @FollowsBlueprint molecule-presentational
export function NameCardBody({ reviewCard, status, fen, onChooseName }: CardBodyProps) {
  const Names = NAMES_BY_ANSWERED[`${isAnswerShown(status)}`];
  return <Names reviewCard={reviewCard} status={status} fen={fen} onChooseName={onChooseName} />;
}
