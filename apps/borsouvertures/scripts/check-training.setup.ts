import { spawn } from 'node:child_process';
import { copyFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { STOCKFISH_DISTRIBUTION } from '../site/src/opponent/stockfish-distribution.core';
import { isForcedSearchNeeded } from './decks/engine-gate.core';
import { startStockfishProcess } from './decks/stockfish-process.adapter';
import {
  buildTrainingGateFinding,
  formatTrainingGateReport,
  listTrainingMoves,
  type MoveToCheck,
  TRAINING_SEARCH_DEPTH,
  type TrainingGateFinding,
} from './training/training-engine-gate.core';
import { readTrainingDocuments, TRAINING_CONTENT_ROOT } from './training/training-files.adapter';
import { readWrittenContent } from './training/written-content-problems.core';

const ENGINE_FOLDER = path.resolve('site/public', STOCKFISH_DISTRIBUTION.publicFolder);

function copyEngineOutsideTheModulePackage(): string {
  const folder = mkdtempSync(path.join(tmpdir(), 'borsouvertures-stockfish-'));
  for (const file of [STOCKFISH_DISTRIBUTION.files.worker, STOCKFISH_DISTRIBUTION.files.wasm]) {
    copyFileSync(path.join(ENGINE_FOLDER, file.fileName), path.join(folder, file.fileName));
  }
  return path.join(folder, STOCKFISH_DISTRIBUTION.files.worker.fileName);
}

const { content, problems } = readWrittenContent(readTrainingDocuments(TRAINING_CONTENT_ROOT));
if (problems.length > 0) {
  console.error(problems.join('\n'));
  throw new Error('check-training needs written content without problems');
}

const stockfish = await startStockfishProcess({
  enginePath: copyEngineOutsideTheModulePackage(),
  spawnEngine: (enginePath) => spawn(process.execPath, [enginePath]),
});

const movesByFen = Map.groupBy(
  listTrainingMoves(content, process.env.CARD ?? null),
  (move) => move.fen,
);

async function checkPosition(
  fen: string,
  moves: readonly MoveToCheck[],
): Promise<TrainingGateFinding[]> {
  const free = await stockfish.searchPosition(fen, TRAINING_SEARCH_DEPTH, null);
  const findings: TrainingGateFinding[] = [];
  let answerCentipawns = free.scoreCentipawns;
  for (const move of moves) {
    const forced = isForcedSearchNeeded(free, move.moveUci)
      ? await stockfish.searchPosition(fen, TRAINING_SEARCH_DEPTH, move.moveUci)
      : free;
    if (move.role === 'answer') answerCentipawns = forced.scoreCentipawns;
    findings.push(
      buildTrainingGateFinding(move, {
        bestCentipawns: free.scoreCentipawns,
        moveCentipawns: forced.scoreCentipawns,
        answerCentipawns,
      }),
    );
  }
  return findings;
}

const findings: TrainingGateFinding[] = [];
for (const [fen, moves] of movesByFen) findings.push(...(await checkPosition(fen, moves)));
stockfish.stop();

console.log(formatTrainingGateReport(findings).join('\n'));
const isPassed = findings.every((finding) => finding.isAccepted);
if (!isPassed) throw new Error('check-training failed, see the moves above');
