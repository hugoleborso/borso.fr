import { readFileSync } from 'node:fs';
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

for (const file of process.argv.slice(2)) {
  const source = parseSource(file, readFileSync(file, 'utf8'));
  for (const node of source.parentOf.keys()) {
    if (node.type !== 'CallExpression' || !TEST_OPENER.test(describeChain(node.callee))) continue;
    const [title] = node.arguments;
    if (title?.type === 'Literal' && typeof title.value === 'string')
      process.stdout.write(`${file}\t${title.value}\n`);
    if (title?.type === 'TemplateLiteral')
      process.stdout.write(`${file}\t${readNodeText(source, title).slice(1, -1)}\n`);
  }
}
