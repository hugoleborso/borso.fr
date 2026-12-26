import { DISPLAY_CLASS } from './display-styles';

type DisplayTitleSize = 'section' | 'screen' | 'celebration';

interface DisplayTitleProps {
  text: string;
  size: DisplayTitleSize;
}

const TITLE_CLASS = DISPLAY_CLASS + ' leading-[1.1] text-balance';

const CLASS_BY_SIZE: Record<DisplayTitleSize, string> = {
  section: TITLE_CLASS + ' text-xl',
  screen: TITLE_CLASS + ' text-3xl shorter:text-2xl',
  celebration: TITLE_CLASS + ' text-4xl max-[22rem]:text-3xl sideways:text-2xl',
};

// @FollowsBlueprint atom-lookup-variants
export function DisplayTitle({ text, size }: DisplayTitleProps) {
  return <h2 className={CLASS_BY_SIZE[size]}>{text}</h2>;
}
