import { LongText } from './LongText';
import { Fragment, type JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { Checkbox, type CheckboxEmphasis } from '../atoms/Checkbox';
import { Chip } from '../atoms/Chip';
import type { ChipTone } from '../atoms/chip.variants';
import { composeClassName } from '../atoms/class-name.utils';
import { Icon, type IconName } from '../atoms/Icon';
import { MeanderRail, type MeanderRailProps } from '../atoms/MeanderRail';
import { PRESSABLE_CLASS_NAME, usePressGesture } from '../../lib/press-gesture.hook';
import { describeTodoRowText } from './todo-row.core';

export type TodoRowNoteTone = 'muted' | 'danger';

export interface TodoRowNote {
  readonly text: string;
  readonly tone: TodoRowNoteTone;
}

export interface TodoRowTag {
  readonly label: string;
  readonly tone: ChipTone;
}

export interface TodoRowLink {
  readonly href: string;
  readonly label: string;
}

const NOTE_CLASS_NAME: Readonly<Record<TodoRowNoteTone, string>> = {
  muted: 'text-ink-muted',
  danger: 'text-danger font-semibold',
};

export interface TodoRowProps {
  readonly text: string;
  readonly isDone: boolean;
  readonly dueLabel: string | null;
  readonly dueTone: ChipTone;
  readonly dueIcon?: IconName;
  readonly onToggle: () => void;
  readonly onOpen?: () => void;
  readonly onDelete?: () => void;
  readonly onLongPress?: () => void;
  readonly emphasis?: CheckboxEmphasis;
  readonly rail?: MeanderRailProps;
  readonly tags?: readonly TodoRowTag[];
  readonly notes?: readonly TodoRowNote[];
  readonly readyRecap?: string | null;
  readonly readyLink?: TodoRowLink;
}

function WholeOnDemand({
  text,
  readerLines,
  preview,
}: {
  readonly text: string;
  readonly readerLines: readonly string[] | null;
  readonly preview: JSX.Element;
}): JSX.Element {
  if (readerLines === null) return preview;
  return (
    <div className="flex flex-col max-h-36">
      <LongText
        title={text}
        titleLine={preview}
        whole={readerLines.map((line) => (
          <p key={line} className="m-0 mb-3 text-reading wrap-anywhere">
            {line}
          </p>
        ))}
      />
    </div>
  );
}

function ReadyLine({
  recap,
  link,
}: {
  readonly recap: string | null;
  readonly link: TodoRowLink;
}): JSX.Element {
  return (
    <div className="flex items-center gap-1 -mt-2 pb-2 pr-2 text-caption text-ink-muted">
      {recap === null ? null : (
        <span className="flex flex-col min-w-0 max-h-11">
          <LongText
            title={link.label}
            titleLine={<span className="block wrap-anywhere">{recap}</span>}
          />
        </span>
      )}
      <a
        href={link.href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={link.label}
        onPointerDown={(event) => event.stopPropagation()}
        className={composeClassName(
          'inline-flex items-center justify-center shrink-0 size-9 -my-2 rounded-md text-patina',
          recap === null ? '-ml-2.5' : '',
        )}
      >
        <Icon name="external" size={16} />
      </a>
    </div>
  );
}

// @FollowsBlueprint molecule-presentational
export function TodoRow({
  text,
  isDone,
  dueLabel,
  dueTone,
  dueIcon = 'calendar',
  onToggle,
  onOpen,
  onDelete,
  onLongPress,
  emphasis = 'none',
  rail,
  tags = [],
  notes = [],
  readyRecap = null,
  readyLink,
}: TodoRowProps): JSX.Element {
  const { t } = useTranslation();
  const press = usePressGesture({
    onSwipeRight: onToggle,
    ...(onDelete === undefined ? {} : { onSwipeLeft: onDelete }),
    ...(onLongPress === undefined ? {} : { onLongPress }),
  });
  const { isTextCut, readerLines } = describeTodoRowText(text, notes);
  const isSwipingRight = press.swipeOffset > 0;
  const isSwipingLeft = press.swipeOffset < 0;
  return (
    <li className="relative overflow-x-clip border-b border-line last:border-b-0">
      <span
        aria-hidden="true"
        className={composeClassName(
          'absolute inset-0 flex items-center pl-4 bg-success-soft text-success',
          isSwipingRight ? 'opacity-100' : 'opacity-0',
        )}
      >
        <Icon name={isDone ? 'undo' : 'check'} size={22} />
      </span>
      <span
        aria-hidden="true"
        className={composeClassName(
          'absolute inset-0 flex items-center justify-end pr-4 bg-danger-soft text-danger',
          isSwipingLeft ? 'opacity-100' : 'opacity-0',
        )}
      >
        <Icon name="remove" size={22} />
      </span>
      <div
        {...press.handlers}
        style={{ transform: `translateX(${String(press.swipeOffset)}px)` }}
        className={composeClassName(
          'relative flex items-start gap-1 min-h-13 bg-surface in-[dialog]:bg-surface-raised touch-pan-y',
          isSwipingRight || isSwipingLeft ? '' : 'transition-transform duration-150',
          PRESSABLE_CLASS_NAME,
        )}
      >
        {rail === undefined ? null : <MeanderRail {...rail} />}
        <Checkbox
          isChecked={isDone}
          label={t('todo.row.toggle', { text })}
          onToggle={onToggle}
          emphasis={emphasis}
        />
        <div className="min-w-0 flex-1">
          <WholeOnDemand
            text={text}
            readerLines={readerLines}
            preview={
              <button
                type="button"
                tabIndex={onOpen === undefined ? -1 : 0}
                onClick={onOpen}
                className="block w-full py-3 pr-2 text-left bg-transparent border-0 font-[inherit] text-[inherit] cursor-pointer"
              >
                <p className="m-0 text-body-sm wrap-anywhere">
                  <span
                    className={composeClassName(
                      isDone ? 'text-ink-muted line-through' : 'text-ink',
                      isTextCut && 'line-clamp-3',
                    )}
                  >
                    {text}
                  </span>
                  {tags.map((tag) => (
                    <Fragment key={tag.label}>
                      {' '}
                      <Chip tone={tag.tone} className="h-5 align-[1px]">
                        {tag.label}
                      </Chip>
                    </Fragment>
                  ))}
                </p>
                {notes.map((note) => (
                  <p
                    key={note.text}
                    className={composeClassName(
                      'm-0 mt-0.5 text-caption',
                      NOTE_CLASS_NAME[note.tone],
                    )}
                  >
                    {note.text}
                  </p>
                ))}
                {dueLabel === null ? null : (
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    <Chip tone={isDone ? 'neutral' : dueTone}>
                      <Icon name={dueIcon} size={13} />
                      {dueLabel}
                    </Chip>
                  </div>
                )}
              </button>
            }
          />
          {readyLink === undefined ? null : <ReadyLine recap={readyRecap} link={readyLink} />}
        </div>
      </div>
    </li>
  );
}
