import { memo } from 'react';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { FigureBody } from '@site/components/molecules/FigureBody';
import { readPortRate } from '@site/lib/board/board-drawing.utils';
import { HEX_RADIUS } from '@site/lib/board/board-geometry.core';
import { layOutSail, readPortSign, selectPortResourceKey } from '@site/lib/board/board-port.utils';
import { MARK } from '@site/lib/board/board-proportions.utils';
import type { PortLayout } from '@site/lib/board/port-placing.core';
import { useTranslation } from 'react-i18next';

interface PortShipProps {
  readonly port: PortLayout;
  readonly smallestFont: number;
}

const HALF = 2;

// @FollowsBlueprint molecule-presentational
export const PortShip = memo(function PortShip({ port, smallestFont }: PortShipProps) {
  const { t } = useTranslation('game');
  const painted = readPortSign(port.trade);
  const sail = layOutSail(port, smallestFont);
  const rate = readPortRate(port.trade);
  const resourceKey = selectPortResourceKey(port.trade);
  const label =
    resourceKey === null
      ? t('board.port', { rate })
      : t('board.resourcePort', { rate, resource: t(resourceKey) });
  const icon = sail.sign.height * (1 - MARK.port.signInset * HALF);
  return (
    <g data-port={port.trade.kind} role="img" aria-label={label}>
      <FigureBody sprite="port-ship" colour={null} at={port.ship} scale={port.scale} />
      {painted === null ? null : (
        <>
          <rect
            x={sail.sign.centre.x - sail.sign.width / HALF}
            y={sail.sign.centre.y - sail.sign.height / HALF}
            width={sail.sign.width}
            height={sail.sign.height}
            rx={HEX_RADIUS * port.scale * MARK.port.signRadius}
            style={{ fill: painted.paint }}
          />
          <GameIcon
            concept={painted.glyph}
            size={icon}
            x={sail.sign.centre.x - icon / HALF}
            y={sail.sign.centre.y - icon / HALF}
            color={painted.ink}
          />
        </>
      )}
      <text
        x={sail.rate.at.x}
        y={sail.rate.at.y}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={sail.rate.font}
        className="font-semibold"
        style={{ fill: 'var(--color-ink)' }}
      >
        {t('board.portRate', { rate })}
      </text>
    </g>
  );
});
