import { GameIcon } from '@site/components/atoms/GameIcon';
import { PortCornerDot } from '@site/components/atoms/PortCornerDot';
import { readPortRate } from '@site/lib/board/board-drawing.utils';
import { HEX_RADIUS } from '@site/lib/board/board-geometry.core';
import {
  measurePortTagWidth,
  PORT_COIN_RADIUS,
  PORT_TAG_HEIGHT,
  type PortLayout,
} from '@site/lib/board/board-layout.core';
import { readPortPaint } from '@site/lib/board/board-port.utils';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { useTranslation } from 'react-i18next';

interface PortCoinProps {
  readonly port: PortLayout;
}

const HALF = 2;

// @FollowsBlueprint molecule-presentational
export function PortCoin({ port }: PortCoinProps) {
  const { t } = useTranslation('game');
  const { port: proportions } = MARK;
  const paint = readPortPaint(port.trade);
  const rim = HEX_RADIUS * proportions.rim;
  const galleon = PORT_COIN_RADIUS * proportions.galleon;
  const tagWidth = measurePortTagWidth(port.trade);
  const tagLeft = port.tag.x - tagWidth / HALF;
  const glyphSize = HEX_RADIUS * proportions.tagGlyph;
  const glyphInset = HEX_RADIUS * proportions.tagGlyphInset;
  const glyphs = paint.glyph === null ? [] : [paint.glyph];
  const textLeft = glyphs.length === 0 ? tagLeft : tagLeft + glyphInset + glyphSize;
  return (
    <g data-port={port.trade.kind}>
      {port.corners.map((corner) => (
        <PortCornerDot key={`${corner.x}-${corner.y}`} at={corner} fill={paint.dot} />
      ))}
      <circle
        cx={port.coin.x + HEX_RADIUS * proportions.shadowShift.x}
        cy={port.coin.y + HEX_RADIUS * proportions.shadowShift.y}
        r={PORT_COIN_RADIUS + rim}
        opacity={proportions.shadowOpacity}
        style={{ fill: 'var(--color-piece-shadow)' }}
      />
      <circle
        cx={port.coin.x}
        cy={port.coin.y}
        r={PORT_COIN_RADIUS + rim}
        style={{ fill: 'var(--color-ink)' }}
      />
      <circle
        cx={port.coin.x}
        cy={port.coin.y}
        r={PORT_COIN_RADIUS}
        strokeWidth={rim}
        style={{ fill: paint.coin, stroke: 'var(--color-on-dark)' }}
      />
      <GameIcon
        concept="marker.port"
        size={galleon}
        x={port.coin.x - galleon / HALF}
        y={port.coin.y - galleon / HALF - PORT_COIN_RADIUS * proportions.galleonLift}
        color={paint.ink}
      />
      <rect
        x={tagLeft}
        y={port.tag.y - PORT_TAG_HEIGHT / HALF}
        width={tagWidth}
        height={PORT_TAG_HEIGHT}
        rx={HEX_RADIUS * proportions.tagRadius}
        strokeWidth={HEX_RADIUS * proportions.tagStroke}
        strokeOpacity={proportions.tagStrokeOpacity}
        style={{ fill: 'var(--color-card-stock)', stroke: 'var(--color-ink)' }}
      />
      {glyphs.map((glyph) => (
        <g key={glyph}>
          <rect
            x={tagLeft + glyphInset}
            y={port.tag.y - glyphSize / HALF}
            width={glyphSize}
            height={glyphSize}
            rx={HEX_RADIUS * proportions.tagGlyphRadius}
            style={{ fill: paint.coin }}
          />
          <GameIcon
            concept={glyph}
            size={glyphSize - HEX_RADIUS * proportions.tagGlyphPadding * HALF}
            x={tagLeft + glyphInset + HEX_RADIUS * proportions.tagGlyphPadding}
            y={port.tag.y - glyphSize / HALF + HEX_RADIUS * proportions.tagGlyphPadding}
            color={paint.ink}
          />
        </g>
      ))}
      <text
        x={(textLeft + tagLeft + tagWidth) / HALF}
        y={port.tag.y + HEX_RADIUS * proportions.tagTextLift}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={HEX_RADIUS * proportions.tagFont}
        className="font-display"
        style={{ fill: 'var(--color-ink)' }}
      >
        {t('board.portRate', { rate: readPortRate(port.trade) })}
      </text>
    </g>
  );
}
