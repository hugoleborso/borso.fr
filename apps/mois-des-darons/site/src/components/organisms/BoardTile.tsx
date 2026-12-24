/** @Feature boards */

import type { BoardComponent } from '@domain/board.types';
import { clsx } from 'clsx';
import { useDeferredValue, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { BoardData } from '../../lib/board-data/board-facts.core';
import { composeSliderCourse } from '../../lib/board-data/board-slider.core';
import { useBoardWording } from '../../lib/board-data/board-wording.hook';
import { useSliderPlay } from '../molecules/slider-play.hook';
import { SliderBar } from '../molecules/SliderBar';
import { selectTileTone, TILE_TONE_CLASS } from './board-tile.core';
import { BoardComponentSheet } from './BoardComponentSheet';
import { BoardDrawing } from './BoardDrawing';

interface BoardTileProps {
  readonly component: BoardComponent;
  readonly data: BoardData;
  readonly isEnlarged: boolean;
  readonly onEnlarge: () => void;
  readonly onReduce: () => void;
}

// @FollowsBlueprint organism-presentational
export function BoardTile({ component, data, isEnlarged, onEnlarge, onReduce }: BoardTileProps) {
  const { t } = useTranslation();
  const wording = useBoardWording(data);
  const course = composeSliderCourse(component, data);
  const play = useSliderPlay(course?.positions.length ?? 0, course?.stepMilliseconds ?? 0);
  const { position, pauseOnceGone } = play;
  const drawnPosition = useDeferredValue(position);
  const drawing = useMemo(
    () => (
      <BoardDrawing
        kind={component.kind}
        component={component}
        data={data}
        position={drawnPosition}
        focus={null}
      />
    ),
    [component, data, drawnPosition],
  );
  const title = wording.nameComponent(component);
  const sliderBar =
    course === null ? null : (
      <SliderBar
        label={wording.nameDimension(course.slider.dimension)}
        positionLabel={wording.writePosition(course.slider, course.positions[position] ?? '')}
        play={play}
      />
    );
  return (
    <section
      ref={pauseOnceGone}
      className={clsx('flex min-w-0 flex-1 flex-col', TILE_TONE_CLASS[selectTileTone(component)])}
    >
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the button inside sends the same click for a keyboard and a screen reader, and cannot hold the drawing, which has an angle of its own to turn */}
      <div
        onClick={onEnlarge}
        className="relative flex min-h-0 flex-1 cursor-zoom-in flex-col gap-1 overflow-clip px-2.5 py-2 lg:gap-2 lg:px-4 lg:py-3"
      >
        <button
          type="button"
          aria-label={t('boards.enlarge', {
            title: component.kind === 'text' ? component.text : title,
          })}
          className="absolute inset-0 cursor-zoom-in focus-visible:outline-current focus-visible:-outline-offset-3"
        />
        {title === '' ? null : (
          <h2 className="line-clamp-3 shrink-0 text-[0.8125rem] leading-[1.15] font-bold wrap-break-word lg:text-base lg:leading-tight">
            {title}
          </h2>
        )}
        <div className="relative min-h-0 flex-1">{drawing}</div>
      </div>
      {sliderBar}
      {isEnlarged ? (
        <BoardComponentSheet
          component={component}
          data={data}
          position={drawnPosition}
          sliderBar={sliderBar}
          onClose={onReduce}
        />
      ) : null}
    </section>
  );
}
