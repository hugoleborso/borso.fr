import type { ReactNode } from 'react';

interface TrainingFigureProps {
  value: ReactNode;
  label: string;
}

/**
 * @Blueprint atom-text-sized-by-its-box
 * @BlueprintName Atom Text Sized By Its Box
 * @BlueprintUsage Use for a text that holds on one line in a box whose width follows the screen, such as a figure in a column.
 * @BlueprintDescription The box is a container and the letters take their size from it, in `cqi`, with the size of the design as the ceiling. The share is 100 divided by the width of the longest text in letters: a score of two numbers is 2.9 times its size, so 34 fits. One constant size beside columns in proportion leaves the column on a narrow screen, and nothing shows it until the text touches its neighbour.
 */
export function TrainingFigure({ value, label }: TrainingFigureProps) {
  return (
    <div className="@container flex flex-col-reverse justify-end min-w-0">
      <dt className="text-sm font-bold leading-tight">{label}</dt>
      <dd className="text-figure font-heading font-heavy leading-none tabular-nums">{value}</dd>
    </div>
  );
}
