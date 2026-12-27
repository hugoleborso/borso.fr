import { existsSync, readFileSync } from 'node:fs';
import { listPathsToGrade } from './tested-sources.core.ts';

const changed = readFileSync(process.stdin.fd, 'utf8').split('\n').filter(Boolean);
const scopes = process.argv.slice(2).map((scope) => scope.replace(/\/$/u, ''));

console.log(listPathsToGrade(changed, scopes, { has: existsSync }).join('\n'));
