import { type DefaultTreeAdapterTypes, parse } from 'parse5';

type HtmlNode = DefaultTreeAdapterTypes.Node;

export interface TagMention {
  readonly line: number;
  readonly attributes: ReadonlyMap<string, string> | null;
}

function listNodes(node: HtmlNode): HtmlNode[] {
  const children = 'childNodes' in node ? node.childNodes : [];
  const nested = 'content' in node ? [...children, node.content] : children;
  return [node, ...nested.flatMap(listNodes)];
}

function listOffsets(text: string, name: string): number[] {
  return [...text.matchAll(new RegExp(`<${name}(?![\\w-])`, 'giu'))].map(({ index }) => index);
}

export function listTagMentions(html: string, name: string): TagMention[] {
  const nodes = listNodes(parse(html, { sourceCodeLocationInfo: true }));
  const attributesByOffset = new Map(
    nodes.flatMap((node) =>
      'attrs' in node
        ? [
            [
              node.sourceCodeLocation?.startOffset,
              new Map(node.attrs.map((attribute) => [attribute.name, attribute.value])),
            ] as const,
          ]
        : [],
    ),
  );
  const commentedOffsets = new Set<number>();
  for (const node of nodes) {
    if ('data' in node && node.sourceCodeLocation) {
      const { startOffset, endOffset } = node.sourceCodeLocation;
      const comment = html.slice(startOffset, endOffset);
      for (const offset of listOffsets(comment, name)) commentedOffsets.add(startOffset + offset);
    }
  }
  return listOffsets(html, name)
    .filter((offset) => !commentedOffsets.has(offset))
    .map((offset) => ({
      line: html.slice(0, offset).split('\n').length,
      attributes: attributesByOffset.get(offset) ?? null,
    }));
}
