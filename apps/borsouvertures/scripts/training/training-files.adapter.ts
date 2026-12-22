import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const TRAINING_CONTENT_ROOT = path.resolve('content/training');

const WRITTEN_FILE_NAMES = ['plans', 'strategy', 'patterns', 'words', 'endgames'];

function readDocument(filePath: string): unknown {
  return JSON.parse(String(readFileSync(filePath)));
}

// @FollowsBlueprint adapter-external-service
export function readTrainingDocuments(root: string): Record<string, unknown> {
  return Object.fromEntries(
    WRITTEN_FILE_NAMES.map((fileName) => ({
      fileName,
      filePath: path.join(root, `${fileName}.json`),
    }))
      .filter(({ filePath }) => existsSync(filePath))
      .map(({ fileName, filePath }) => [fileName, readDocument(filePath)]),
  );
}
