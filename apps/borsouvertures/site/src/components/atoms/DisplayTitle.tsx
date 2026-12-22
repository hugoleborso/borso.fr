type DisplayTitleSize = 'section' | 'screen' | 'celebration';

interface DisplayTitleProps {
  text: string;
  size: DisplayTitleSize;
}

const TITLE_CLASS = 'font-heading font-heavy leading-none tracking-heading text-balance';

const CLASS_BY_SIZE: Record<DisplayTitleSize, string> = {
  section: TITLE_CLASS + ' text-xl',
  screen: TITLE_CLASS + ' text-2xl',
  celebration: TITLE_CLASS + ' text-5xl',
};

// @FollowsBlueprint atom-lookup-variants
export function DisplayTitle({ text, size }: DisplayTitleProps) {
  return <h2 className={CLASS_BY_SIZE[size]}>{text}</h2>;
}
