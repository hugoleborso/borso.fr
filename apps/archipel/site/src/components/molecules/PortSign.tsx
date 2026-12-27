import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { BoardNumeral } from '@site/components/atoms/BoardNumeral';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { PictureOnBoard } from '@site/components/molecules/PictureOnBoard';
import { readPortRate } from '@site/lib/board/board-drawing.utils';
import {
  layOutSign,
  measureSignRadius,
  readSignPicture,
  selectPortResourceKey,
} from '@site/lib/board/board-port.utils';
import { SEEN_DEPTH } from '@site/lib/board/board-tilt.utils';
import type { PortLayout } from '@site/lib/board/port-placing.core';
import { cutTilePicture } from '@site/lib/board/tile-atlas.core';

interface PortSignProps {
  readonly port: PortLayout;
  readonly smallestFont: number;
}

const INK = 'var(--color-token-ink)';

// @FollowsBlueprint molecule-presentational
export const PortSign = memo(function PortSign({ port, smallestFont }: PortSignProps) {
  const { t } = useTranslation('game');
  const { trade, sign, scale } = port;
  const { face, rate: written, icon } = layOutSign(port, smallestFont);
  const radius = measureSignRadius(scale);
  const rate = readPortRate(trade);
  const resourceKey = selectPortResourceKey(trade);
  const label =
    resourceKey === null
      ? t('board.port', { rate })
      : t('board.resourcePort', { rate, resource: t(resourceKey) });
  const resource = trade.kind === 'resource' ? trade.resource : null;
  const paint = resource === null ? 'token-face' : `tile-${resource}`;
  return (
    <g data-port={trade.kind} role="img" aria-label={label} style={{ fill: INK }}>
      <PictureOnBoard
        cut={cutTilePicture(readSignPicture(trade), sign, scale)}
        plain={
          <ellipse
            cx={face.x}
            cy={face.y}
            rx={radius}
            ry={radius * SEEN_DEPTH}
            style={{ fill: `var(--color-${paint})` }}
          />
        }
      />
      {resource === null ? null : (
        <GameIcon
          concept={`resource.${resource}`}
          size={icon.size}
          x={icon.at.x}
          y={icon.at.y}
          color={INK}
        />
      )}
      <BoardNumeral baseline={written.at} font={written.font}>
        {t('board.portRate', { rate })}
      </BoardNumeral>
    </g>
  );
});
