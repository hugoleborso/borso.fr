import { fitText } from '../../lib/text-fit.adapter';

const fitFigure = (figure: HTMLElement | null) => fitText(figure, Number.POSITIVE_INFINITY);

interface FittedFigureProps {
  readonly children: string;
}

// @FollowsBlueprint atom-plain
export function FittedFigure({ children }: FittedFigureProps) {
  return (
    <div className="absolute inset-0 flex items-center">
      <p
        key={children}
        ref={fitFigure}
        className="w-full text-center font-display leading-none whitespace-nowrap data-cramped:whitespace-normal text-brick"
      >
        {children}
      </p>
    </div>
  );
}
