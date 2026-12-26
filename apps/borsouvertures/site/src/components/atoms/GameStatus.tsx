import type { ReactNode } from 'react';

type GameStatusVariant = 'shown' | 'spoken';

interface GameStatusProps {
  text: string;
  variant: GameStatusVariant;
  children?: ReactNode;
}

const THREE_LINES_WIDTH_CLASS = 'min-w-[min(9.25rem,100%-8.75rem)]';
const CLOSE_BUTTON_LABEL_CLASS = '[&~button>span]:leading-none';

const CLASS_BY_VARIANT: Record<GameStatusVariant, string> = {
  shown:
    'flex flex-col justify-center gap-1.5 text-sm leading-tight ' +
    THREE_LINES_WIDTH_CLASS +
    ' ' +
    CLOSE_BUTTON_LABEL_CLASS,
  spoken: 'sr-only',
};

// @FollowsBlueprint atom-lookup-variants
export function GameStatus({ text, variant, children }: GameStatusProps) {
  return (
    <div className={CLASS_BY_VARIANT[variant]}>
      <p role="status">{text}</p>
      {children}
    </div>
  );
}
