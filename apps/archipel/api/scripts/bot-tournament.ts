import { BOT_LEVELS, BOT_STYLES, EXPANSIONS, MODES } from '@domain/game-settings.types';
import { makeBotSettings, playBotGame } from '../src/bots/bot-game.test-utils';

/**
 * @Blueprint dev-measuring-script
 * @BlueprintName A script that measures by playing, run by hand
 * @BlueprintUsage Use for a figure too slow for the test suite, such as how often one bot level beats another. It prints, and nothing imports it.
 * @BlueprintDescription Plays whole games through the same policy the API calls, with seeded draws, so the same arguments print the same figures. Its arguments name the table and a missing one takes its default. A games count that is not a positive whole number, or a seat count other than 2, 4 or 6, is refused with the usage line.
 */
const TEAMS = 2;
const POSITIVE_INTEGER_PATTERN = /^[1-9]\d*$/u;
const USAGE = 'bot-tournament.ts [games] [2, 4 or 6 seats] [map name] [rush] [sea] [cities]';
const RECORD_BUDGET = 6000;
const POINT_TARGET = 10;
const CITIES_POINT_TARGET = 13;
// eslint-disable-next-line no-magic-numbers -- the even table sizes, where both levels hold as many seats
const EVEN_SEAT_COUNTS = [2, 4, 6] as const;

const [gamesWord = '400', seatsWord = '4', mapName = 'tournament', ...options] =
  process.argv.slice(TEAMS);
const games = Number(gamesWord);
const seatCount = EVEN_SEAT_COUNTS.find((count) => count === Number(seatsWord));
const mode = MODES.find((candidate) => options.includes(candidate));
const expansions = EXPANSIONS.filter((expansion) => options.includes(expansion));
const pointTarget = expansions.includes('cities') ? CITIES_POINT_TARGET : POINT_TARGET;

if (seatCount === undefined) throw new Error(USAGE);
if (!POSITIVE_INTEGER_PATTERN.test(gamesWord)) throw new Error(USAGE);

for (const [index, stronger] of BOT_LEVELS.slice(1).entries()) {
  const weaker = BOT_LEVELS[index] ?? 'beginner';
  const winners = Array.from({ length: games }, (_, game) => {
    const table = Math.floor(game / TEAMS);
    const style = BOT_STYLES[table % BOT_STYLES.length] ?? 'merchant';
    const isWeakerFirst = game % TEAMS === 0;
    const pair = isWeakerFirst ? [weaker, stronger] : [stronger, weaker];
    const { final } = playBotGame({
      settings: makeBotSettings({
        mode: mode ?? 'classic',
        expansions,
        seatCount,
        pointTarget,
        mapLayout: 'generated',
        mapSeed: `${mapName}-${table}`,
      }),
      profiles: pair.map((level) => ({ level, style })),
      seed: game * TEAMS + 1,
      recordBudget: RECORD_BUDGET,
    });
    return pair[(final.winner ?? Number.NaN) % TEAMS];
  });
  const countWins = (level?: string) => winners.filter((winner) => winner === level).length;
  process.stdout.write(
    `${weaker} ${countWins(weaker)} | ${stronger} ${countWins(stronger)} | no winner ${countWins()}\n`,
  );
}
