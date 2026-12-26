import type { z } from 'zod';
import { listNameCandidates } from '../instruments/lineup-names.core';
import {
  type NamedLineupInput,
  readLineupNames,
  resolveNamedLineupOrRefuse,
} from '../instruments/instruments.service';
import { parseToolFields, pickReference } from '../mcp/mcp.service';
import {
  songChordChartsSchema,
  type songChartToolInputSchema,
  type songCreateInputSchema,
  type songUpdateInputSchema,
  sourceTrackHitsSchema,
  type SourceTrackToolInput,
} from './songs.schema';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

type SongChartToolInput = z.infer<typeof songChartToolInputSchema>;
type SongCharts = z.output<typeof songChordChartsSchema>;
type SongCreateInput = z.infer<typeof songCreateInputSchema>;
type SongUpdateInput = z.infer<typeof songUpdateInputSchema>;

// @FollowsBlueprint service-read-model
async function resolveChartInstrumentsOrRefuse(
  charts: readonly SongChartToolInput[],
): Promise<SongCharts> {
  addWideEventFields({ 'song.charts': charts.length });
  const candidates = listNameCandidates((await readLineupNames()).instruments);
  const resolved = charts.map(({ instruments, label, ...content }) => ({
    ...content,
    instrumentIds: (instruments ?? []).map((reference) =>
      pickReference('instrument', candidates, reference),
    ),
    label: label ?? null,
  }));
  return parseToolFields(songChordChartsSchema, resolved);
}

interface SongToolReferences {
  readonly defaultLineup: NamedLineupInput | undefined;
  readonly charts: readonly SongChartToolInput[] | undefined;
  readonly sourceTracks: readonly SourceTrackToolInput[] | undefined;
}

export async function buildSongUpdate(
  changes: Omit<SongUpdateInput, keyof SongToolReferences>,
  { defaultLineup, charts, sourceTracks }: SongToolReferences,
): Promise<SongUpdateInput> {
  return {
    ...changes,
    ...(defaultLineup === undefined
      ? {}
      : { defaultLineup: await resolveNamedLineupOrRefuse(defaultLineup) }),
    ...(charts === undefined ? {} : { charts: await resolveChartInstrumentsOrRefuse(charts) }),
    ...(sourceTracks === undefined
      ? {}
      : { sourceTracks: parseToolFields(sourceTrackHitsSchema, sourceTracks) }),
  };
}

export async function buildSongCreate(
  input: Omit<SongCreateInput, keyof SongToolReferences>,
  { defaultLineup, charts, sourceTracks }: SongToolReferences,
): Promise<SongCreateInput> {
  return {
    ...input,
    defaultLineup:
      defaultLineup === undefined ? {} : await resolveNamedLineupOrRefuse(defaultLineup),
    charts: charts === undefined ? [] : await resolveChartInstrumentsOrRefuse(charts),
    sourceTracks: parseToolFields(sourceTrackHitsSchema, sourceTracks ?? []),
  };
}
