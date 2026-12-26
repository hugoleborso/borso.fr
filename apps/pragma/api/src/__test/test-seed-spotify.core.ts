import type { songExternalLinkSchema } from '../songs/songs.schema';
import type { z } from 'zod';
import { ISRC_THE_FAKE_LACKS } from './fake-spotify.core';

export interface SeedRecording {
  readonly isrcs: string[];
  readonly links: z.output<typeof songExternalLinkSchema>[];
}

const RECORDING_BY_TITLE: Readonly<Record<string, SeedRecording>> = {
  'Slow Burn': { isrcs: ['ZZPRG2600001'], links: [] },
  'Midnight Drive': { isrcs: ['ZZPRG2600002'], links: [] },
  Lightning: { isrcs: ['ZZPRG2600003'], links: [] },
  Afterglow: { isrcs: [ISRC_THE_FAKE_LACKS], links: [] },
  'Last Call': {
    isrcs: [],
    links: [
      {
        url: 'https://open.spotify.com/track/PastedLastCall00000000',
        provider: 'spotify',
        comment: '',
      },
    ],
  },
};

const NOT_RECORDED: SeedRecording = { isrcs: [], links: [] };

// @FollowsBlueprint core-projection
export function readSeedRecording(title: string): SeedRecording {
  return RECORDING_BY_TITLE[title] ?? NOT_RECORDED;
}
