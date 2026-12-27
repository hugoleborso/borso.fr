/** @Feature instruments */

import { DEFAULT_INSTRUMENT_POSITION, FALLBACK_INSTRUMENT_ICON } from '@domain/instrument.core';
import { useLiveQuery } from '@tanstack/react-db';
import { useMemo } from 'react';
import type { api } from '../api.client';
import { useBandChange } from '../band/band-change.hook';
import { useBandRead } from '../band/band-read.hook';
import { changeBand, changeBandRow, readBand } from '../band/band.setup';
import type { ChangeOf } from '../band/refused-changes.core';
import type { Identified } from './repeated-creation.core';

type InstrumentCreateVariables = Identified<
  Parameters<typeof api.api.instruments.$post>[0]['json']
>;
type InstrumentUpdateVariables = { id: string } & ChangeOf<
  Pick<
    Parameters<(typeof api.api.instruments)[':id']['$put']>[0]['json'],
    'name' | 'family' | 'icon'
  >
>;

interface InstrumentOrder {
  readonly instrumentIds: readonly string[];
  readonly instrumentIdsSeen: readonly string[];
}

// @FollowsBlueprint query-band-read
export function useInstrumentsList() {
  const { collections } = readBand();
  const { data: instruments } = useLiveQuery((query) =>
    query
      .from({ instrument: collections.instruments })
      .orderBy(({ instrument }) => instrument.position)
      .orderBy(({ instrument }) => instrument.name, { stringSort: 'locale' }),
  );
  return useBandRead(
    ['instruments'],
    useMemo(() => ({ instruments }), [instruments]),
  );
}

// @FollowsBlueprint query-band-change
export function useCreateInstrument() {
  const { instruments } = readBand().collections;
  return useBandChange((variables: InstrumentCreateVariables) =>
    changeBand('createInstrument', () => {
      instruments.insert({
        ...variables,
        icon: variables.icon ?? FALLBACK_INSTRUMENT_ICON,
        position: variables.position ?? DEFAULT_INSTRUMENT_POSITION,
        players: [],
      });
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useUpdateInstrument() {
  const { instruments } = readBand().collections;
  return useBandChange(({ id, seen, ...patch }: InstrumentUpdateVariables) =>
    changeBandRow('updateInstrument', 'instruments', id, {
      patch,
      draw: () => {
        instruments.update(id, (instrument) => {
          Object.assign(instrument, patch);
        });
      },
      seen,
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useReorderInstruments() {
  const { instruments } = readBand().collections;
  return useBandChange(({ instrumentIds, instrumentIdsSeen }: InstrumentOrder) =>
    changeBand(
      'reorderInstruments',
      () => {
        for (const [position, id] of instrumentIds.entries()) {
          const isListed = instruments.has(id);
          if (!isListed) continue;
          instruments.update(id, (instrument) => {
            Object.assign(instrument, { position });
          });
        }
      },
      { instrumentIds, seen: { instrumentIdsSeen } },
    ),
  );
}

// @FollowsBlueprint query-band-change
export function useDeleteInstrument() {
  const { instruments } = readBand().collections;
  return useBandChange(({ id }: { readonly id: string }) =>
    changeBand('deleteInstrument', () => {
      const isListed = instruments.has(id);
      if (isListed) instruments.delete(id);
    }),
  );
}
