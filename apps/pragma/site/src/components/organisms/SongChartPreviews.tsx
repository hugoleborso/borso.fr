/** @Feature songs */

import { type JSX, type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../lib/api.client';
import type { SongRecord } from '../../lib/queries/songs.queries';
import { useSignedChartUrl } from '../../lib/queries/uploads.queries';
import { CHART_KIND_ICON, selectChordProText } from '../../routes/catalog/chart-kind.utils';
import { type ChartSwitchSurface, useChartSwitch } from '../../routes/catalog/chart-switch.hook';
import type { NamedInstrument } from '../../routes/catalog/chart-title.utils';
import { clampSemitoneOffset } from '../../routes/catalog/scene-view.core';
import { Card } from '../atoms/Card';
import { composeClassName } from '../atoms/class-name.utils';
import { Icon } from '../atoms/Icon';
import { EmptyState } from '../molecules/EmptyState';
import { TransposeStepper } from '../molecules/TransposeStepper';
import { TextPreview } from '../molecules/TextPreview';
import { UploadedChartPreview } from '../molecules/UploadedChartPreview';
import { ChordChartSwitcher } from './ChordChartSwitcher';
import { ChordChartViewer } from './ChordChartViewer';

type SongChart = SongRecord['charts'][number];

export interface SongChartPreviewsProps {
  readonly charts: readonly SongChart[];
  readonly instruments: readonly NamedInstrument[];
  readonly heldInstrumentIds: readonly string[] | null;
  readonly surface: ChartSwitchSurface;
  readonly previewClassName: string;
  readonly action?: ReactNode;
}

// @FollowsBlueprint organism-query-owning
export function SongChartPreviews({
  charts,
  instruments,
  heldInstrumentIds,
  surface,
  previewClassName,
  action = null,
}: SongChartPreviewsProps): JSX.Element {
  const { t } = useTranslation();
  const chartSwitch = useChartSwitch(charts, heldInstrumentIds, surface);
  const shownChart = charts[chartSwitch.shownIndex];
  if (shownChart === undefined) {
    return (
      <EmptyState icon="text" action={action}>
        {t('catalog.noChordChart')}
      </EmptyState>
    );
  }
  return (
    <>
      <ChordChartSwitcher
        charts={charts}
        instruments={instruments}
        shownIndex={chartSwitch.shownIndex}
        onPick={chartSwitch.pick}
      />
      <ChartPreviewCard chart={shownChart} className={previewClassName} action={action} />
    </>
  );
}

interface ChartPreviewCardProps {
  readonly chart: SongChart;
  readonly className: string;
  readonly action: ReactNode;
}

// @FollowsBlueprint organism-query-owning
function ChartPreviewCard({ chart, className, action }: ChartPreviewCardProps): JSX.Element {
  const { t } = useTranslation();
  const [semitones, setSemitones] = useState(0);
  const uploadedChart = chart.kind === 'chordpro' ? null : chart;
  const signedChartUrlQuery = useSignedChartUrl(uploadedChart?.s3Key ?? null);
  const chordProText = selectChordProText(chart);

  const uploadedPreview =
    uploadedChart === null ? null : (
      <UploadedChartPreview
        kind={uploadedChart.kind}
        objectKey={uploadedChart.s3Key}
        signedPreviewUrl={signedChartUrlQuery.data?.getUrl ?? null}
        errorMessage={
          signedChartUrlQuery.error instanceof ApiError ? signedChartUrlQuery.error.message : null
        }
      />
    );

  return (
    <Card variant="bare" className={composeClassName('flex flex-col', className)}>
      <div className="flex min-h-13 shrink-0 items-center gap-2 border-b border-rule bg-sunk px-3.5 py-2">
        <Icon name={CHART_KIND_ICON[chart.kind]} size="sm" className="text-ink-soft" />
        <span className="flex-1 text-meta font-medium">{t('catalog.previewTitle')}</span>
        {chordProText === null ? null : (
          <TransposeStepper
            semitones={semitones}
            onTransposeBy={(delta) =>
              setSemitones((current) => clampSemitoneOffset(current + delta))
            }
          />
        )}
        {action}
      </div>
      <TextPreview
        name={t('catalog.previewTitle')}
        className="min-h-0 flex-1 p-4"
        firstLines={
          chordProText === null ? (
            uploadedPreview
          ) : (
            <ChordChartViewer source={chordProText} semitones={semitones} compact isPreview />
          )
        }
        wholeText={
          chordProText === null ? (
            uploadedPreview
          ) : (
            <ChordChartViewer source={chordProText} semitones={semitones} compact />
          )
        }
      />
    </Card>
  );
}
