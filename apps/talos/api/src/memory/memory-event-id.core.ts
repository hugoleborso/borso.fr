const HEXADECIMAL = 16;
const TIME_DIGITS = 12;
const TIME_HIGH_DIGITS = 8;
const SEQUENCE_DIGITS = 6;
const SEQUENCE_HIGH_DIGITS = 3;
const SEQUENCE_COUNT = HEXADECIMAL ** SEQUENCE_DIGITS;
const NODE_DIGITS = 12;

// @FollowsBlueprint core-decision
export function composeEventId(occurredAt: Date, sequence: number, randomUuid: string): string {
  const time = occurredAt.getTime().toString(HEXADECIMAL).padStart(TIME_DIGITS, '0');
  const rank = (sequence % SEQUENCE_COUNT).toString(HEXADECIMAL).padStart(SEQUENCE_DIGITS, '0');
  return [
    time.slice(0, TIME_HIGH_DIGITS),
    time.slice(TIME_HIGH_DIGITS),
    `7${rank.slice(0, SEQUENCE_HIGH_DIGITS)}`,
    `8${rank.slice(SEQUENCE_HIGH_DIGITS)}`,
    randomUuid.slice(-NODE_DIGITS),
  ].join('-');
}
