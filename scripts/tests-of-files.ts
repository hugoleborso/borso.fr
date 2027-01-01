import { globSync } from 'node:fs';
import { listTestsOf } from './tested-sources.core.ts';

const [workspace = '.', ...sources] = process.argv.slice(2);
const folders = new Set(sources.map((source) => source.replace(/[^/]*$/u, '')));
const files = new Set(
  [...folders].flatMap((folder) => globSync(`${folder}*.{ts,tsx}`, { cwd: workspace })),
);

console.log(listTestsOf(sources, files).join(','));
