import { useTranslation } from 'react-i18next';
import { BoardSample } from '@/components/atoms/BoardSample';
import { PictureOption } from '@/components/atoms/PictureOption';
import { setBoardStyle, useAppState } from '@/state/appState';
import { boardThemes } from '@/theme/boardThemes.utils';
import { buildPieceUrl } from '@/theme/piece-sets.utils';

// @FollowsBlueprint molecule-presentational
export function BoardPicker() {
  const { t } = useTranslation();
  const { boardStyle, lookId, pieceSet } = useAppState();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 font-bold">{t('top-bar.board-style.label')}</legend>
      <div className="grid grid-cols-3 gap-1">
        {boardThemes.map((theme) => (
          <PictureOption
            key={theme.id}
            label={t(theme.nameKey)}
            groupName="board"
            isChosen={theme.id === boardStyle}
            onChoose={() => setBoardStyle(theme.id)}
          >
            <BoardSample
              theme={theme}
              whitePieceUrl={buildPieceUrl(pieceSet, lookId, 'wN')}
              blackPieceUrl={buildPieceUrl(pieceSet, lookId, 'bN')}
            />
          </PictureOption>
        ))}
      </div>
    </fieldset>
  );
}
