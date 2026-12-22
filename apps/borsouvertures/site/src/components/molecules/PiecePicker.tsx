import { useTranslation } from 'react-i18next';
import { BoardSample } from '@/components/atoms/BoardSample';
import { PictureOption } from '@/components/atoms/PictureOption';
import { setPieceSet, useAppState } from '@/state/appState';
import { getBoardTheme } from '@/theme/boardThemes.utils';
import { buildPieceUrl, PIECE_SETS } from '@/theme/piece-sets.utils';

// @FollowsBlueprint molecule-presentational
export function PiecePicker() {
  const { t } = useTranslation();
  const { boardStyle, lookId, pieceSet } = useAppState();
  const theme = getBoardTheme(boardStyle);
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 font-bold">{t('looks.pieces')}</legend>
      <div className="grid grid-cols-3 gap-1">
        {PIECE_SETS.map((offered) => (
          <PictureOption
            key={offered.id}
            label={t(offered.nameKey)}
            groupName="pieces"
            isChosen={offered.id === pieceSet}
            onChoose={() => setPieceSet(offered.id)}
          >
            <BoardSample
              theme={theme}
              whitePieceUrl={buildPieceUrl(offered.id, lookId, 'wQ')}
              blackPieceUrl={buildPieceUrl(offered.id, lookId, 'bN')}
            />
          </PictureOption>
        ))}
      </div>
    </fieldset>
  );
}
