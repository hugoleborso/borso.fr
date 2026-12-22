/**
 * @vitest-environment node
 */

import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readTrainingDocuments, TRAINING_CONTENT_ROOT } from './training-files.adapter';

// @FollowsBlueprint test-node-adapter
describe('readTrainingDocuments', () => {
  it('points at the content the application ships', () => {
    expect(TRAINING_CONTENT_ROOT).toBe(path.resolve('content/training'));
  });

  it('reads the five files by their names', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'borsouvertures-training-'));
    for (const fileName of ['plans', 'strategy', 'patterns', 'words', 'endgames', 'other']) {
      writeFileSync(path.join(root, `${fileName}.json`), `["${fileName}"]`);
    }
    expect(readTrainingDocuments(root)).toEqual({
      plans: ['plans'],
      strategy: ['strategy'],
      patterns: ['patterns'],
      words: ['words'],
      endgames: ['endgames'],
    });
  });

  it('leaves out a file nobody has written yet', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'borsouvertures-training-'));
    writeFileSync(path.join(root, 'words.json'), '[]');
    expect(readTrainingDocuments(root)).toEqual({ words: [] });
  });
});
