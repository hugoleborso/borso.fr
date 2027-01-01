import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../atoms/Icon';
import { Show } from '../atoms/Show';
import { ShrinkingGap } from '../atoms/ShrinkingGap';
import { TabPanel } from '../atoms/TabPanel';
import { TabStrip } from '../molecules/TabStrip';
import { WaiverConsent } from './WaiverConsent';
import { countGaps, type FormGaps, hasNoGap, type RegistrationFormTab } from './form-gaps.core';

const SUBMIT_CLASS =
  'flex min-h-12 short:min-h-11 shrink-0 items-center justify-between gap-2 border-2 border-ink bg-rust px-4 font-display type-22 font-black uppercase text-on-rust disabled:opacity-50';

interface RegistrationFormTabsProps {
  readonly idPrefix: string;
  readonly mainLabel: string;
  readonly main: ReactNode;
  readonly details: ReactNode;
  readonly submit: ReactNode;
  readonly isSubmittable: boolean;
  readonly hasAcceptedWaiver: boolean;
  readonly onWaiverChange: (hasAcceptedWaiver: boolean) => void;
  readonly gaps: FormGaps;
  readonly selected: RegistrationFormTab;
  readonly onSelect: (tab: RegistrationFormTab) => void;
}

// @FollowsBlueprint organism-presentational
export function RegistrationFormTabs({
  idPrefix,
  mainLabel,
  main,
  details,
  submit,
  isSubmittable,
  hasAcceptedWaiver,
  onWaiverChange,
  gaps,
  selected,
  onSelect,
}: RegistrationFormTabsProps) {
  const { t } = useTranslation();
  return (
    <>
      <TabStrip
        idPrefix={idPrefix}
        label={t('shotgun.tabs.label')}
        options={[
          { value: 'main', label: mainLabel },
          { value: 'details', label: t('shotgun.tabs.details'), isIncomplete: !hasNoGap(gaps) },
        ]}
        selected={selected}
        onSelect={onSelect}
      />
      <ShrinkingGap />
      <Show when={selected === 'main'}>
        <TabPanel idPrefix={idPrefix} value="main">
          {main}
          <ShrinkingGap />
          <WaiverConsent
            id={`${idPrefix}-waiver`}
            isChecked={hasAcceptedWaiver}
            onCheckedChange={onWaiverChange}
          />
          <ShrinkingGap />
          <Show when={hasNoGap(gaps)}>
            <button
              type="submit"
              // eslint-disable-next-line borso/submit-names-what-it-refuses -- the button itself reads « waiver.to-sign », the one thing left to do on this tab
              disabled={!isSubmittable}
              className={SUBMIT_CLASS}
            >
              <Show when={hasAcceptedWaiver}>{submit}</Show>
              <Show when={!hasAcceptedWaiver}>
                {t('waiver.to-sign')}
                <Icon name="lock" />
              </Show>
            </button>
          </Show>
          <Show when={!hasNoGap(gaps)}>
            <button
              type="button"
              className={SUBMIT_CLASS}
              onClick={() => {
                onSelect('details');
              }}
            >
              {t('shotgun.complete-details', { total: countGaps(gaps) })}
              <Icon name="arrow-right" />
            </button>
          </Show>
        </TabPanel>
      </Show>
      <Show when={selected === 'details'}>
        <TabPanel idPrefix={idPrefix} value="details">
          {details}
        </TabPanel>
      </Show>
    </>
  );
}
