import { readFileSync } from 'node:fs';
import { parseSource, readNodeText } from '../architecture/syntax-tree.ts';

const PLAIN = /^(it|test)(\.(only|skip|concurrent|sequential|fails))*$/u;
const CURRIED = /^(it|test)(\.\w+)*\.(each|skipIf|runIf|for)(\.\w+)*$/u;

for (const file of process.argv.slice(2)) {
  const source = parseSource(file, readFileSync(file, 'utf8'));
  for (const node of source.parentOf.keys()) {
    if (node.type !== 'CallExpression') continue;
    const [title] = node.arguments;
    const { callee } = node;
    const table = callee.type === 'CallExpression' ? callee.callee : 'tag' in callee && callee.tag;
    const isOpener = (table ? CURRIED : PLAIN).test(readNodeText(source, table || callee));
    const isText = title?.type === 'Literal' ? typeof title.value === 'string' : false;
    if (isOpener && title !== undefined && (isText || title.type === 'TemplateLiteral'))
      process.stdout.write(`${file}\t${readNodeText(source, title).slice(1, -1)}\n`);
  }
}
