const BYTES_PER_MEBIBYTE = 1_048_576;
const LARGEST_PHOTO_MEBIBYTES = 5;

interface InputBounds {
  readonly minimum: number;
  readonly maximum: number;
}

type BoundedInput =
  | 'votePoints'
  | 'goalPoints'
  | 'pseudoLength'
  | 'passwordLength'
  | 'taskTitleLength'
  | 'taskDetailLength'
  | 'refusalReasonLength'
  | 'photoBytes'
  | 'boardNameLength'
  | 'boardCells'
  | 'componentTitleLength'
  | 'componentTextLength'
  | 'lightTextLength'
  | 'lightThreshold'
  | 'filterValues'
  | 'filterValueLength';

// @FollowsBlueprint core-lookup-table
export const INPUT_BOUNDS = {
  votePoints: { minimum: 1, maximum: 100 },
  goalPoints: { minimum: 1, maximum: 9_999 },
  pseudoLength: { minimum: 2, maximum: 16 },
  passwordLength: { minimum: 8, maximum: 128 },
  taskTitleLength: { minimum: 1, maximum: 80 },
  taskDetailLength: { minimum: 0, maximum: 500 },
  refusalReasonLength: { minimum: 1, maximum: 280 },
  photoBytes: { minimum: 1, maximum: LARGEST_PHOTO_MEBIBYTES * BYTES_PER_MEBIBYTE },
  boardNameLength: { minimum: 1, maximum: 40 },
  boardCells: { minimum: 1, maximum: 8 },
  componentTitleLength: { minimum: 0, maximum: 60 },
  componentTextLength: { minimum: 0, maximum: 120 },
  lightTextLength: { minimum: 0, maximum: 24 },
  lightThreshold: { minimum: 0, maximum: 99_999 },
  filterValues: { minimum: 1, maximum: 100 },
  filterValueLength: { minimum: 1, maximum: 64 },
} as const satisfies Readonly<Record<BoundedInput, InputBounds>>;
