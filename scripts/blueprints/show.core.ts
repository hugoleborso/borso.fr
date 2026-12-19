// @FollowsBlueprint utils-pure-module
export interface ShownBlueprint {
  readonly id: string;
  readonly name: string;
  readonly usage: string;
  readonly description: string;
  readonly filePath: string;
  readonly lineNumber: number;
  readonly layer: string;
  readonly isTest: boolean;
  readonly followerCount: number;
}

export type Selection =
  | { readonly kind: 'blueprint'; readonly blueprint: ShownBlueprint }
  | {
      readonly kind: 'layer';
      readonly layer: string;
      readonly blueprints: readonly ShownBlueprint[];
    }
  | { readonly kind: 'unknown'; readonly query: string; readonly nearIds: readonly string[] };

function byAdoption(first: ShownBlueprint, second: ShownBlueprint): number {
  return second.followerCount - first.followerCount || first.id.localeCompare(second.id);
}

export function selectBlueprints(query: string, blueprints: readonly ShownBlueprint[]): Selection {
  const named = blueprints.find((blueprint) => blueprint.id === query);
  if (named !== undefined) return { kind: 'blueprint', blueprint: named };

  const ofLayer = blueprints.filter((blueprint) => blueprint.layer === query);
  if (ofLayer.length > 0) {
    return { kind: 'layer', layer: query, blueprints: ofLayer.toSorted(byAdoption) };
  }

  return {
    kind: 'unknown',
    query,
    nearIds: blueprints
      .map((blueprint) => blueprint.id)
      .filter((id) => id.includes(query))
      .toSorted(),
  };
}

const COMMENT_LINE = /^\s*(?:\/\/|\/\*|\*)/;
const COMMENT_OR_BLANK_LINE = /^\s*(?:\/\/.*|\/\*.*|\*.*)?$/;
const CLOSING_LINE = /^\s*[)\]}]/;

function indentationOf(line: string): number {
  return line.length - line.trimStart().length;
}

function isNextStatement(line: string, declarationIndentation: number): boolean {
  return line !== '' && indentationOf(line) <= declarationIndentation && !CLOSING_LINE.test(line);
}

export function extractExample(fileContent: string, lineNumber: number): string {
  const lines = fileContent.split('\n');
  const annotationIndex = lineNumber - 1;
  const start =
    lines.slice(0, annotationIndex).findLastIndex((line) => !COMMENT_LINE.test(line)) + 1;

  const fromAnnotation = lines.slice(annotationIndex);
  const declaration = fromAnnotation.find((line) => !COMMENT_OR_BLANK_LINE.test(line));
  if (declaration === undefined) return lines.slice(start).join('\n').trimEnd();

  const declarationStart = annotationIndex + fromAnnotation.indexOf(declaration);
  const declarationIndentation = indentationOf(declaration);
  const nextStatementOffset = lines
    .slice(declarationStart + 1)
    .findIndex((line) => isNextStatement(line, declarationIndentation));
  const end =
    nextStatementOffset === -1 ? lines.length : declarationStart + 1 + nextStatementOffset;
  return lines.slice(start, end).join('\n').trimEnd();
}

function adoptionOf(blueprint: ShownBlueprint): string {
  const kind = blueprint.isTest ? 'test, ' : '';
  return `${kind}${blueprint.followerCount} follower(s)`;
}

export function renderBlueprint(blueprint: ShownBlueprint, fileContent: string): string {
  return [
    `# ${blueprint.id} (${blueprint.name})`,
    '',
    `Layer: ${blueprint.layer} (${adoptionOf(blueprint)})`,
    `Path: ${blueprint.filePath}:${blueprint.lineNumber}`,
    `Usage: ${blueprint.usage}`,
    `Marker: // @FollowsBlueprint ${blueprint.id}`,
    '',
    '```ts',
    extractExample(fileContent, blueprint.lineNumber),
    '```',
    '',
  ].join('\n');
}

function renderLine(blueprint: ShownBlueprint): string {
  return `- ${blueprint.id} (${adoptionOf(blueprint)}, ${blueprint.filePath}:${blueprint.lineNumber}): ${blueprint.usage}`;
}

export function renderLayer(layer: string, blueprints: readonly ShownBlueprint[]): string {
  return [
    `# Blueprints of the ${layer} layer, most followed first`,
    '',
    ...blueprints.map(renderLine),
    '',
    'Run `scripts/blueprint.sh show <id>` for the source of one.',
    '',
  ].join('\n');
}

export function renderList(blueprints: readonly ShownBlueprint[]): string {
  const layers = [...new Set(blueprints.map((blueprint) => blueprint.layer))].toSorted();
  return layers
    .map((layer) =>
      [
        `## ${layer}`,
        '',
        ...blueprints
          .filter((blueprint) => blueprint.layer === layer)
          .toSorted(byAdoption)
          .map(renderLine),
        '',
      ].join('\n'),
    )
    .join('\n');
}

export function renderUnknown(query: string, nearIds: readonly string[]): string {
  const near = nearIds.length > 0 ? ` Did you mean: ${nearIds.join(', ')}?` : '';
  return `No blueprint and no layer is named \`${query}\`.${near} Run \`scripts/blueprint.sh list\` to see every blueprint by layer.`;
}
