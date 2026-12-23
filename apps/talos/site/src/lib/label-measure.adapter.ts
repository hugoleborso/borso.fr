import {
  buildLabelFont,
  LABEL_FONT,
  type MeasureText,
} from '../components/organisms/around-label.core';

export interface TextMeter {
  font: string;
  measureText: (text: string) => { readonly width: number };
}

const AVERAGE_LETTER_WIDTH = 0.6;

// @FollowsBlueprint injected-storage-slice
export function buildLabelMeter(meter: TextMeter | null): MeasureText {
  if (meter === null) {
    return (text, part) => text.length * LABEL_FONT[part].size * AVERAGE_LETTER_WIDTH;
  }
  return (text, part) => {
    Object.assign(meter, { font: buildLabelFont(part, 1) });
    return meter.measureText(text).width;
  };
}
