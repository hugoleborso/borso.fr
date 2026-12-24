import type { Graph } from '@domain/graph.core';
import { readMemoryGraphSource } from '../memory/memory-pwa.service';
import { projectStoredGraph } from './graph.core';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

// @FollowsBlueprint service-read-model
export async function readGraph(date: string | undefined): Promise<Graph> {
  const source = await readMemoryGraphSource();
  addWideEventFields({
    'graph.entities': source.entities.length,
    'graph.commitments': source.commitments.length,
    'graph.relations': source.relations.length,
  });
  return projectStoredGraph(source, date ?? null);
}
