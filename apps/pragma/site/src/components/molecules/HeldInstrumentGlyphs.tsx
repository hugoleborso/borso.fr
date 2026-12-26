/** @Feature setlists */

import type { JSX } from 'react';
import type { InstrumentIcon } from '@domain/instrument.core';
import { isExtremeName } from '../../lib/title-size.utils';
import { composeClassName } from '../atoms/class-name.utils';
import { Icon, type IconSize } from '../atoms/Icon';
import { RecordName } from '../atoms/RecordName';
import { INSTRUMENT_ICON_GLYPH } from './lineup-slots.core';

export interface HeldInstrumentGlyph {
  readonly instrumentId: string;
  readonly name: string;
  readonly icon: InstrumentIcon;
  readonly isNameNeeded: boolean;
}

export interface HeldInstrumentGlyphsProps {
  readonly instruments: readonly HeldInstrumentGlyph[];
  readonly size: IconSize;
}

// @FollowsBlueprint molecule-presentational
export function HeldInstrumentGlyphs({
  instruments,
  size,
}: HeldInstrumentGlyphsProps): JSX.Element {
  return (
    <span className="flex min-w-0 items-center gap-2 text-accent">
      {instruments.map((instrument) => (
        <span
          key={instrument.instrumentId}
          role="img"
          aria-label={instrument.name}
          title={instrument.name}
          className={composeClassName(
            'inline-flex items-center gap-1',
            isExtremeName(instrument.name) ? 'min-w-0' : 'shrink-0',
          )}
        >
          <Icon name={INSTRUMENT_ICON_GLYPH[instrument.icon]} size={size} />
          {instrument.isNameNeeded ? (
            <RecordName
              name={instrument.name}
              keptLines="one"
              className="text-label tracking-wider uppercase"
            />
          ) : null}
        </span>
      ))}
    </span>
  );
}
