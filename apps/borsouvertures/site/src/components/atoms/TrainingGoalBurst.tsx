const COLUMN_COUNT = 8;
const ROW_COUNT = 18;
const MILLISECONDS_PER_SQUARE = 45;
const CENTRE_COLUMN = 3.5;
const CENTRE_ROW = 8;

interface GoalSquare {
  id: string;
  className: string;
  delay: string;
}

const SQUARE_CLASS_BY_PARITY = [
  'aspect-square bg-goal-tile animate-goal-tile',
  'aspect-square bg-goal-tile-even animate-goal-tile',
];

const SQUARES: readonly GoalSquare[] = Array.from(
  { length: COLUMN_COUNT * ROW_COUNT },
  (_, index) => {
    const column = index % COLUMN_COUNT;
    const row = Math.floor(index / COLUMN_COUNT);
    const distance = Math.hypot(column - CENTRE_COLUMN, row - CENTRE_ROW);
    return {
      id: `${String(column)}-${String(row)}`,
      className: String(SQUARE_CLASS_BY_PARITY[(column + row) % SQUARE_CLASS_BY_PARITY.length]),
      delay: `${String(Math.round(distance * MILLISECONDS_PER_SQUARE))}ms`,
    };
  },
);

// @FollowsBlueprint atom-plain
export function TrainingGoalBurst() {
  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
      <div className="grid grid-cols-8">
        {SQUARES.map((square) => (
          <span
            key={square.id}
            className={square.className}
            style={{ animationDelay: square.delay }}
          />
        ))}
      </div>
    </div>
  );
}
