import { memo } from 'react';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { PortCornerDot } from '@site/components/atoms/PortCornerDot';
import { readPortRate } from '@site/lib/board/board-drawing.utils';
import { HEX_RADIUS } from '@site/lib/board/board-geometry.core';
import { readPortPaint, selectPortResourceKey } from '@site/lib/board/board-port.utils';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { PORT_COIN_RADIUS, type PortLayout } from '@site/lib/board/port-placing.core';
import { useTranslation } from 'react-i18next';

interface PortCoinProps {
  readonly port: PortLayout;
}

const HALF = 2;

// @FollowsBlueprint molecule-presentational
export const PortCoin = memo(function PortCoin({ port }: PortCoinProps) {
  const { t } = useTranslation('game');
  const { port: proportions } = MARK;
  const paint = readPortPaint(port.trade);
  const rim = HEX_RADIUS * proportions.rim;
  const galleon = PORT_COIN_RADIUS * proportions.galleon;
  const tagRadius = HEX_RADIUS * port.tagScale;
  const tagLeft = port.tag.centre.x - port.tag.width / HALF;
  const glyphSize = tagRadius * proportions.tagGlyph;
  const glyphInset = tagRadius * proportions.tagGlyphInset;
  const glyphs = paint.glyph !== null && port.hasGlyph ? [paint.glyph] : [];
  const textLeft = port.hasGlyph ? tagLeft + glyphInset + glyphSize : tagLeft;
  const rate = readPortRate(port.trade);
  const resourceKey = selectPortResourceKey(port.trade);
  const label =
    resourceKey === null
      ? t('board.port', { rate })
      : t('board.resourcePort', { rate, resource: t(resourceKey) });
  return (
    <g data-port={port.trade.kind} role="img" aria-label={label}>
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
        y={port.tag.centre.y - port.tag.height / HALF}
        width={port.tag.width}
        height={port.tag.height}
        rx={tagRadius * proportions.tagRadius}
        strokeWidth={tagRadius * proportions.tagStroke}
        strokeOpacity={proportions.tagStrokeOpacity}
        style={{ fill: 'var(--color-card-stock)', stroke: 'var(--color-ink)' }}
      />
      {glyphs.map((glyph) => (
        <g key={glyph}>
          <rect
            x={tagLeft + glyphInset}
            y={port.tag.centre.y - glyphSize / HALF}
            width={glyphSize}
            height={glyphSize}
            rx={tagRadius * proportions.tagGlyphRadius}
            style={{ fill: paint.coin }}
          />
          <GameIcon
            concept={glyph}
            size={glyphSize - tagRadius * proportions.tagGlyphPadding * HALF}
            x={tagLeft + glyphInset + tagRadius * proportions.tagGlyphPadding}
            y={port.tag.centre.y - glyphSize / HALF + tagRadius * proportions.tagGlyphPadding}
            color={paint.ink}
          />
        </g>
      ))}
      <text
        x={(textLeft + tagLeft + port.tag.width) / HALF}
        y={port.tag.centre.y + tagRadius * proportions.tagTextLift}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={tagRadius * proportions.tagFont}
        className="font-display"
        style={{ fill: 'var(--color-ink)' }}
      >
        {t('board.portRate', { rate })}
      </text>
    </g>
  );
});
