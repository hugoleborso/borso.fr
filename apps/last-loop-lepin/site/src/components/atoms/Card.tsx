import clsx from 'clsx';
import type { CSSProperties, ReactNode } from 'react';

export type CardBodyPadding = 'default' | 'none' | 'even';

const CARD_CLASS = 'flex min-h-0 flex-col border-2 border-ink bg-bg-elev';

const CARD_BODY_CLASS = 'flex min-h-0 flex-1 flex-col';

const CLASS_BY_PADDING: Readonly<Record<CardBodyPadding, string>> = {
  default: 'px-5 py-4 short:py-2 with-offer:short:py-0.5',
  none: 'p-0',
  even: 'p-5',
};

interface CardProps {
  readonly children: ReactNode;
  readonly className?: string;
  readonly label?: string;
}

// @FollowsBlueprint atom-plain
export function Card({ children, className, label }: CardProps) {
  if (label === undefined) return <div className={clsx(CARD_CLASS, className)}>{children}</div>;
  return (
    <section aria-label={label} className={clsx(CARD_CLASS, className)}>
      {children}
    </section>
  );
}

interface CardBodyProps {
  readonly children: ReactNode;
  readonly padding?: CardBodyPadding;
  readonly className?: string;
  readonly style?: CSSProperties;
}

// @FollowsBlueprint atom-lookup-variants
export function CardBody({ children, padding = 'default', className, style }: CardBodyProps) {
  return (
    <div className={clsx(CARD_BODY_CLASS, CLASS_BY_PADDING[padding], className)} style={style}>
      {children}
    </div>
  );
}
