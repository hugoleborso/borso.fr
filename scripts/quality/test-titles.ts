import { parseSource, readNodeText, type SyntaxNode } from '../architecture/syntax-tree.ts';

const TEST_OPENER =
  /^(it|test)(\.(only|skip|concurrent|sequential|fails)|\.(each|skipIf|runIf|for)\(\))*$/u;

function describeChain(node: SyntaxNode): string {
  if (node.type === 'Identifier') return node.name;
  if (node.type === 'CallExpression') return `${describeChain(node.callee)}()`;
  if (node.type === 'TaggedTemplateExpression') return `${describeChain(node.tag)}()`;
  if (node.type !== 'MemberExpression' || node.property.type !== 'Identifier') return '';
  return `${describeChain(node.object)}.${node.property.name}`;
}

export function listTestTitles(file: string, text: string): string[] {
  const source = parseSource(file, text);
  return [...source.parentOf.keys()].flatMap((node) => {
    if (node.type !== 'CallExpression' || !TEST_OPENER.test(describeChain(node.callee))) return [];
    const [title] = node.arguments;
    if (title?.type === 'Literal' && typeof title.value === 'string') return [title.value];
    return title?.type === 'TemplateLiteral' ? [readNodeText(source, title).slice(1, -1)] : [];
  });
}
