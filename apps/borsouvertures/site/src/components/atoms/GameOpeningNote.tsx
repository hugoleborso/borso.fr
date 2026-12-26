import { useTranslation } from 'react-i18next';
import type { BookLeaver } from '@/games/game-book.core';
import type { BookExitView } from '@/games/game-page.core';
import type { ValueByFlag } from '@/lib/componentTable.types';
import { selectLocalizedText } from '@/training/training-view.core';

const EXIT_KEY_BY_LEAVER = {
  reader: 'games.page.book.reader',
  opponent: 'games.page.book.opponent',
  'book-end': 'games.page.book.end',
} as const satisfies Record<BookLeaver, string>;

const NAME_CLASS = 'text-sm leading-tight text-ink-muted';

// @FollowsBlueprint component-lookup-table
const NAME_CLASS_BY_MOVES_SHOWN: ValueByFlag<string> = {
  true: NAME_CLASS + ' truncate',
  false: NAME_CLASS + ' text-pretty',
};

interface GameOpeningNoteProps {
  name: string;
  bookExit: BookExitView | null;
  position: number;
  onShow: (position: number) => void;
}

// @FollowsBlueprint atom-plain
export function GameOpeningNote({ name, bookExit, position, onShow }: GameOpeningNoteProps) {
  const { t, i18n } = useTranslation();
  if (bookExit === null) return <p className={NAME_CLASS_BY_MOVES_SHOWN.false}>{name}</p>;
  const { ply, by, move, movesText } = bookExit;
  const areMovesShown = position === ply && movesText !== null;
  return (
    <div className="relative flex flex-col items-start -mt-2 text-sm leading-tight">
      <div className="flex flex-col justify-end w-full min-h-9">
        <p className={NAME_CLASS_BY_MOVES_SHOWN[`${areMovesShown}`]}>{name}</p>
        <p role="status">
          {areMovesShown
            ? t('games.page.book.moves', { moves: selectLocalizedText(movesText, i18n.language) })
            : null}
        </p>
      </div>
      <button
        type="button"
        className="font-bold text-left underline underline-offset-2 after:absolute after:inset-0"
        onClick={() => onShow(ply)}
      >
        {t(EXIT_KEY_BY_LEAVER[by], { move: selectLocalizedText(move, i18n.language) })}
      </button>
    </div>
  );
}
