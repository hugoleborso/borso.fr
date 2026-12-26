import type { PlacedText, TextTone } from './chart-drawing.types';

const CLASS_BY_TONE: Readonly<Record<TextTone, string>> = {
  name: 'fill-ink-soft',
  value: 'fill-ink font-bold',
  'on-dark': 'fill-paper font-bold',
  floating: 'fill-ink stroke-paper stroke-3 font-bold [paint-order:stroke]',
};

interface ChartTextsProps {
  readonly texts: readonly PlacedText[];
}

// @FollowsBlueprint atom-lookup-variants
export function ChartTexts({ texts }: ChartTextsProps) {
  return texts.map(({ key, text, x, y, anchor, tone }) => (
    <text key={key} x={x} y={y} textAnchor={anchor} className={CLASS_BY_TONE[tone]}>
      {text}
    </text>
  ));
}
