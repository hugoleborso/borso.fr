import type { ReactNode } from 'react';

export type StagePanelNeed = 'small' | 'medium' | 'large';

interface BoardStageProps {
  label: string;
  header: ReactNode;
  board: ReactNode;
  panel: ReactNode;
  panelNeed?: StagePanelNeed;
}

const SCREEN_CLASS =
  'flex flex-col items-center w-full h-svh overflow-clip [container:screen/size] ' +
  'pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] ' +
  'landscape:pr-[max(1rem,env(safe-area-inset-right))] landscape:pl-[max(1rem,env(safe-area-inset-left))] ' +
  'landscape:grid landscape:grid-cols-[auto_minmax(0,26rem)] landscape:justify-center landscape:content-center landscape:gap-x-6';

const ROOM_CLASS =
  '[--evaluation-bar-size:0px] has-[[data-evaluation-bar]]:[--evaluation-bar-size:1.5rem] ' +
  '[--stage-width:calc(100vw_-_env(safe-area-inset-left)_-_env(safe-area-inset-right)_-_var(--evaluation-bar-size))] ' +
  '[--stage-height:calc(100svh_-_env(safe-area-inset-top)_-_env(safe-area-inset-bottom)_-_var(--spacing-stage-header))]';

const BOARD_SIZE_CLASS =
  '[--board-size:max(10rem,min(35rem_-_var(--evaluation-bar-size),var(--stage-width),var(--stage-height)_-_var(--spacing-stage-panel)))] ' +
  'landscape:[--board-size:max(10rem,min(35rem_-_var(--evaluation-bar-size),var(--stage-width)_-_var(--spacing-stage-panel)_-_3.5rem,var(--stage-height)_-_0.75rem))]';

const STAGE_CLASS = SCREEN_CLASS + ' ' + ROOM_CLASS + ' ' + BOARD_SIZE_CLASS;

const STAGE_CLASS_BY_NEED: Record<StagePanelNeed, string> = {
  small: STAGE_CLASS + ' min-[22rem]:portrait:shorter:[--spacing-stage-panel:12rem]',
  medium: STAGE_CLASS + ' min-[22rem]:portrait:shorter:[--spacing-stage-panel:12.75rem]',
  large: STAGE_CLASS + ' min-[22rem]:portrait:shorter:[--spacing-stage-panel:14.375rem]',
};

const HEADER_CLASS =
  'flex items-center shrink-0 w-full max-w-140 h-stage-header pb-board-frame landscape:col-span-2 landscape:max-w-none';

const PANEL_CLASS =
  'relative flex flex-1 flex-col gap-2 w-full max-w-140 min-h-0 px-4 pt-3 pb-3 portrait:shorter:gap-1 portrait:shorter:pt-2 portrait:shorter:pb-2 ' +
  'landscape:max-w-none landscape:h-(--board-size) landscape:p-0';

// @FollowsBlueprint atom-plain
export function BoardStage({ label, header, board, panel, panelNeed = 'medium' }: BoardStageProps) {
  return (
    <section data-board-stage aria-label={label} className={STAGE_CLASS_BY_NEED[panelNeed]}>
      <div className={HEADER_CLASS}>{header}</div>
      {board}
      <div data-board-stage-panel className={PANEL_CLASS}>
        {panel}
      </div>
    </section>
  );
}
