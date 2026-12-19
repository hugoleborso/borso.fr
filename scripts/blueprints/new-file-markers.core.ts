// @FollowsBlueprint utils-pure-module
import { isTestFile } from '../test-file.core.js';
import { inferLayer } from './blueprint-utils.js';

export interface DeclaredBlueprint {
  readonly id: string;
  readonly filePath: string;
}

export interface MarkerCensus {
  readonly scannedPaths: readonly string[];
  readonly markedPaths: ReadonlySet<string>;
  readonly blueprints: readonly DeclaredBlueprint[];
  readonly followerCounts: ReadonlyMap<string, number>;
}

export interface UnmarkedNewFile {
  readonly filePath: string;
  readonly layer: string;
  readonly mostFollowedBlueprintId: string;
  readonly blueprintCount: number;
}

const HELD_ROOT = 'apps/';
const LAYERS_WITHOUT_A_SHAPE: ReadonlySet<string> = new Set(['unknown', 'declaration']);

function isHeldPath(filePath: string): boolean {
  return (
    filePath.startsWith(HELD_ROOT) &&
    !isTestFile(filePath) &&
    !LAYERS_WITHOUT_A_SHAPE.has(inferLayer(filePath))
  );
}

interface LayerBlueprints {
  readonly mostFollowedId: string;
  readonly count: number;
}

function summariseBlueprintsByLayer(census: MarkerCensus): Map<string, LayerBlueprints> {
  function followersOf(blueprintId: string): number {
    return census.followerCounts.get(blueprintId) ?? 0;
  }
  function isMoreFollowed(candidate: string, incumbent: string): boolean {
    const lead = followersOf(candidate) - followersOf(incumbent);
    // Stryker disable next-line EqualityOperator: equivalent mutant, two blueprints never share an identifier, which blueprint-indexing refuses
    return lead > 0 || (lead === 0 && candidate < incumbent);
  }

  const byLayer = new Map<string, LayerBlueprints>();
  for (const blueprint of census.blueprints) {
    if (isTestFile(blueprint.filePath)) continue;
    const layer = inferLayer(blueprint.filePath);
    const known = byLayer.get(layer);
    if (known === undefined) {
      byLayer.set(layer, { mostFollowedId: blueprint.id, count: 1 });
      continue;
    }
    byLayer.set(layer, {
      mostFollowedId: isMoreFollowed(blueprint.id, known.mostFollowedId)
        ? blueprint.id
        : known.mostFollowedId,
      count: known.count + 1,
    });
  }
  return byLayer;
}

function selectMostlyMarkedLayers(
  census: MarkerCensus,
  addedPaths: ReadonlySet<string>,
): Set<string> {
  const balanceByLayer = new Map<string, number>();
  for (const filePath of census.scannedPaths) {
    if (addedPaths.has(filePath) || !isHeldPath(filePath)) continue;
    const layer = inferLayer(filePath);
    const step = census.markedPaths.has(filePath) ? 1 : -1;
    balanceByLayer.set(layer, (balanceByLayer.get(layer) ?? 0) + step);
  }
  return new Set(
    [...balanceByLayer.entries()].filter(([, balance]) => balance > 0).map(([layer]) => layer),
  );
}

export function listUnmarkedNewFiles(
  addedPaths: readonly string[],
  census: MarkerCensus,
): UnmarkedNewFile[] {
  const added = new Set(addedPaths);
  const scanned = new Set(census.scannedPaths);
  const blueprintsByLayer = summariseBlueprintsByLayer(census);
  const mostlyMarked = selectMostlyMarkedLayers(census, added);

  const unmarked: UnmarkedNewFile[] = [];
  for (const filePath of [...added].sort()) {
    if (!scanned.has(filePath) || !isHeldPath(filePath)) continue;
    if (census.markedPaths.has(filePath)) continue;
    const layer = inferLayer(filePath);
    const blueprints = blueprintsByLayer.get(layer);
    if (blueprints === undefined || !mostlyMarked.has(layer)) continue;
    unmarked.push({
      filePath,
      layer,
      mostFollowedBlueprintId: blueprints.mostFollowedId,
      blueprintCount: blueprints.count,
    });
  }
  return unmarked;
}

export function describeUnmarkedNewFile(file: UnmarkedNewFile): string {
  const others =
    file.blueprintCount > 1
      ? ` \`scripts/blueprint.sh show ${file.layer}\` lists the ${file.blueprintCount} blueprints of the layer.`
      : '';
  return (
    `${file.filePath}: a new \`${file.layer}\` file carries no \`// @FollowsBlueprint <id>\`. ` +
    `Run \`scripts/blueprint.sh show ${file.mostFollowedBlueprintId}\`, copy its shape, and put ` +
    `\`// @FollowsBlueprint ${file.mostFollowedBlueprintId}\` on the line above the declaration that follows it.` +
    others +
    ' If none fits, the file is a new pattern, so declare it with a `@Blueprint` block, as `scripts/blueprint.sh show <id>` prints one.'
  );
}
