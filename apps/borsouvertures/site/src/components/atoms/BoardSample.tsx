import type { BoardTheme } from '@/theme/boardThemes.utils';

interface BoardSampleProps {
  theme: BoardTheme;
  whitePieceUrl: string;
  blackPieceUrl: string;
}

// @FollowsBlueprint atom-plain
export function BoardSample({ theme, whitePieceUrl, blackPieceUrl }: BoardSampleProps) {
  return (
    <span
      aria-hidden="true"
      className="grid grid-cols-2 w-22 shorter:w-18 max-w-full overflow-hidden rounded-lg shadow-board"
    >
      <span style={{ backgroundColor: theme.light }}>
        <img src={blackPieceUrl} alt="" className="block w-full aspect-square" />
      </span>
      <span style={{ backgroundColor: theme.dark }}>
        <img src={whitePieceUrl} alt="" className="block w-full aspect-square" />
      </span>
    </span>
  );
}
