import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import postgres from 'postgres';
import { type PlayerColor, type PlayerIcon, suggestMark } from '@domain/player-mark.core';
import { ROUND_COUNT, type RoundPhase } from '@domain/round.core';
import { type BonusCounts, NO_BONUS } from '@domain/scoring.core';
import { setup as applyMigrations } from './setup-postgres';
import { createSoftwareAuthenticator } from './software-authenticator';

const LOCAL_RELYING_PARTY_ID = 'localhost';
const MEMBER_NAME = 'Hugo';
const MEMBER_KEY_FILE = join(tmpdir(), 'skull-king-dev-member.json');
const ACCOUNT_COPY_MIGRATION = new URL(
  '../api/src/database/migrations/0009_copy_accounts_into_better_auth.sql',
  import.meta.url,
);
const STATEMENT_BREAKPOINT = '--> statement-breakpoint';

interface SeededPlayer {
  readonly name: string;
  readonly icon: PlayerIcon;
  readonly color: PlayerColor;
}

interface SeededEntry {
  readonly bid: number;
  readonly tricks?: number;
  readonly bonuses?: Partial<BonusCounts>;
}

const PLAYERS: readonly SeededPlayer[] = [
  { name: 'Hugo', icon: 'skull', color: 'gold' },
  { name: 'Léa', icon: 'bird', color: 'ice' },
  { name: 'Max', icon: 'anchor', color: 'magenta' },
  { name: 'Inès', icon: 'crown', color: 'amethyst' },
];

const ENTRIES_BY_ROUND: ReadonlyMap<number, readonly (SeededEntry | null)[]> = new Map([
  [1, [{ bid: 1 }, { bid: 0 }, { bid: 0 }, { bid: 0 }]],
  [2, [{ bid: 1 }, { bid: 1 }, { bid: 0 }, { bid: 1, tricks: 0 }]],
  [3, [{ bid: 0 }, { bid: 2, bonuses: { standardFourteen: 1 } }, { bid: 1 }, { bid: 0 }]],
  [
    4,
    [
      { bid: 2, tricks: 1 },
      { bid: 1, bonuses: { loot: 1 } },
      { bid: 1, bonuses: { pirateBySkullKing: 1 } },
      { bid: 1 },
    ],
  ],
  [5, [{ bid: 2 }, null, { bid: 1 }, null]],
]);

interface SeededGame {
  readonly joinCode: string;
  readonly phase: RoundPhase;
  readonly currentRound: number;
  readonly players: readonly SeededPlayer[];
  readonly entriesByRound: ReadonlyMap<number, readonly (SeededEntry | null)[]>;
}

const MID_GAME: SeededGame = {
  joinCode: 'BRIG',
  phase: 'bidding',
  currentRound: 5,
  players: PLAYERS,
  entriesByRound: ENTRIES_BY_ROUND,
};

const FULL_TABLE: readonly SeededPlayer[] = [
  'Maximilien-Alexa',
  'Marie-Antoinette',
  'Jean-Christophe',
  'Anne-Charlotte',
  'Pierre-Alexandre',
  'Marie-Françoise',
  'Charles-Édouard',
  'Rose-Emmanuelle',
].map((name, seat) => ({ name, ...suggestMark(seat) }));

const EVERY_ROUND_PLAYED: SeededGame['entriesByRound'] = new Map(
  Array.from({ length: ROUND_COUNT }, (_, index) => [
    index + 1,
    FULL_TABLE.map((_player, seat) => ({
      bid: seat === index % FULL_TABLE.length ? index + 1 : 0,
    })),
  ]),
);

const LAST_ROUND_IN_SCORING: SeededGame = {
  joinCode: 'KRAB',
  phase: 'scoring',
  currentRound: ROUND_COUNT,
  players: FULL_TABLE,
  entriesByRound: EVERY_ROUND_PLAYED,
};

const FINISHED_GAME: SeededGame = {
  ...LAST_ROUND_IN_SCORING,
  joinCode: 'PORT',
  phase: 'finished',
};

const SEEDED_GAMES = [MID_GAME, LAST_ROUND_IN_SCORING, FINISHED_GAME] as const;

async function seedGame(sql: postgres.Sql, now: Date, game: SeededGame): Promise<void> {
  const gameId = randomUUID();
  const playerIds = game.players.map(() => randomUUID());
  await sql`INSERT INTO join_code_claim (join_code, game_id) VALUES (${game.joinCode}, ${gameId})`;
  await sql`INSERT INTO game (id, join_code, phase, current_round, created_at, updated_at)
    VALUES (${gameId}, ${game.joinCode}, ${game.phase}, ${game.currentRound}, ${now}, ${now})`;
  for (const [seat, player] of game.players.entries()) {
    await sql`INSERT INTO player (id, game_id, seat, name, icon, color)
      VALUES (${playerIds[seat] ?? ''}, ${gameId}, ${seat}, ${player.name}, ${player.icon}, ${player.color})`;
  }
  for (const [roundNumber, entries] of game.entriesByRound) {
    for (const [seat, entry] of entries.entries()) {
      if (entry === null) continue;
      const bonuses = { ...NO_BONUS, ...entry.bonuses };
      await sql`INSERT INTO round_entry (game_id, round_number, player_id, bid, is_missed,
        tricks, standard_fourteen, black_fourteen, mermaid_by_pirate, pirate_by_skull_king,
        skull_king_by_mermaid, loot, updated_at)
        VALUES (${gameId}, ${roundNumber}, ${playerIds[seat] ?? ''}, ${entry.bid},
        ${entry.tricks !== undefined}, ${entry.tricks ?? null}, ${bonuses.standardFourteen}, ${bonuses.blackFourteen},
        ${bonuses.mermaidByPirate}, ${bonuses.pirateBySkullKing}, ${bonuses.skullKingByMermaid},
        ${bonuses.loot}, ${now})`;
    }
  }
}

async function seedMemberFromBeforeTheSwitch(sql: postgres.Sql, now: Date): Promise<void> {
  const accountId = randomUUID();
  const authenticator = createSoftwareAuthenticator(LOCAL_RELYING_PARTY_ID);
  await sql`INSERT INTO account (id, name, icon, color, created_at)
    VALUES (${accountId}, ${MEMBER_NAME}, 'skull', 'gold', ${now})`;
  await sql`INSERT INTO passkey (credential_id, account_id, public_key, counter, created_at)
    VALUES (${authenticator.credentialId}, ${accountId},
    ${Buffer.from(authenticator.cosePublicKey)}, 0, ${now})`;
  const copyStatements = readFileSync(ACCOUNT_COPY_MIGRATION, 'utf8')
    .split(STATEMENT_BREAKPOINT)
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);
  for (const statement of copyStatements) await sql.unsafe(statement);
  writeFileSync(MEMBER_KEY_FILE, JSON.stringify({ accountId, ...authenticator.save() }));
}

async function prepareDevelopmentDatabase(): Promise<void> {
  await applyMigrations();
  const sql = postgres(process.env.DATABASE_URL ?? '', { max: 1, onnotice: () => undefined });
  try {
    for (const game of SEEDED_GAMES) await seedGame(sql, new Date(), game);
    await seedMemberFromBeforeTheSwitch(sql, new Date());
  } finally {
    await sql.end({ timeout: 5 });
  }
  process.stdout.write(
    `[dev:db] migrations applied, games seeded, one per phase: ${SEEDED_GAMES.map(({ joinCode, phase }) => `/?game=${joinCode} (${phase})`).join(', ')}\n`,
  );
  process.stdout.write(
    `[dev:db] member ${MEMBER_NAME} seeded with a passkey registered before the switch and copied by migration 0009; its software key is in ${MEMBER_KEY_FILE}\n`,
  );
}

await prepareDevelopmentDatabase();
