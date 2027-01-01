/** @Feature sketches */

import { WaitOfRow } from '@borso/shared/query-cache/row-mutation';
import { SONG_TEXT_FIELD_MAX_LENGTH } from '@domain/input-limits.core';
import type { JSX } from 'react';
import { useState } from 'react';
import { sayWhenGone } from '../../lib/missing-record.utils';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { useReturnTo } from '../../components/molecules/step-back.hook';
import { Badge } from '../../components/atoms/Badge';
import { ConfirmDialog } from '../../components/molecules/ConfirmDialog';
import { NotFoundNotice } from '../../components/molecules/NotFoundNotice';
import { PageHeader } from '../../components/molecules/PageHeader';
import { NameSheet } from '../../components/organisms/NameSheet';
import { SketchEditor } from '../../components/organisms/SketchEditor';
import { SketchHeaderActions } from '../../components/organisms/SketchHeaderActions';
import {
  useCatalogueComposition,
  useDeleteComposition,
  useRenameComposition,
} from '../../lib/queries/compositions.queries';
import { useInspirationsList } from '../../lib/queries/inspirations.queries';
import { useSketch } from '../../lib/queries/sketches.queries';

// @FollowsBlueprint route-detail-page
export function SketchPage(): JSX.Element {
  const { t } = useTranslation();
  const returnTo = useReturnTo();
  const { compositionId } = useParams<{ compositionId: string }>();
  const sketchQuery = useSketch(compositionId ?? '');
  const inspirationsQuery = useInspirationsList();
  const rename = useRenameComposition();
  const remove = useDeleteComposition();
  const catalogue = useCatalogueComposition();
  const [isRenaming, setIsRenaming] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const sketch = sketchQuery.data?.sketch ?? null;

  if (selectReadOutcome([sketchQuery]) === 'loading') {
    return (
      <p className="px-4 sm:px-9 py-4 sm:py-7 text-ink-soft italic text-meta">
        {t('common.loading')}
      </p>
    );
  }
  if (sketch === null) {
    return (
      <NotFoundNotice
        message={sayWhenGone(sketchQuery.error, t('sketch.notFound'))}
        error={sketchQuery.error}
        backTo="/compos"
        backLabel={t('compos.title')}
      />
    );
  }

  const { composition } = sketch;

  return (
    <section className="px-4 sm:px-9 pt-2 low-phone:pt-0 sm:pt-7 max-w-[1280px]">
      <PageHeader
        back={{ to: '/compos', label: t('compos.title') }}
        crumb={t('sketch.title')}
        title={composition.title}
        isTightOnLowPhone
        subtitle={
          composition.songId === null ? null : (
            <Badge tone="accent">{t('compos.inCatalogue')}</Badge>
          )
        }
        actions={
          <WaitOfRow sends={catalogue.sends} row={{ id: composition.id }}>
            {(isCataloguing) => (
              <SketchHeaderActions
                songId={composition.songId}
                isCataloguing={isCataloguing}
                onRename={() => setIsRenaming(true)}
                onCatalogue={() => catalogue.mutate({ id: composition.id })}
              />
            )}
          </WaitOfRow>
        }
      />
      <SketchEditor sketch={sketch} library={inspirationsQuery} />
      {isRenaming ? (
        <NameSheet
          sheetTitle={t('compos.rename')}
          fieldLabel={t('compos.titleField')}
          maxLength={SONG_TEXT_FIELD_MAX_LENGTH}
          initialName={composition.title}
          isNew={false}
          deleteLabel={t('compos.delete')}
          onSave={(title, titleSeen) => {
            const isRenamed = title !== titleSeen;
            if (isRenamed) rename.mutate({ id: composition.id, title, titleSeen });
            setIsRenaming(false);
          }}
          onDelete={() => {
            setIsRenaming(false);
            setIsDeleting(true);
          }}
          onClose={() => setIsRenaming(false)}
        />
      ) : null}
      {isDeleting ? (
        <ConfirmDialog
          question={t('compos.deleteConfirm')}
          confirmLabel={t('compos.delete')}
          onConfirm={() => {
            remove.mutate({ id: composition.id });
            setIsDeleting(false);
            returnTo('/compos');
          }}
          onCancel={() => setIsDeleting(false)}
        />
      ) : null}
    </section>
  );
}
