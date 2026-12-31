import { MAXIMUM_BID_BANANAS, MINIMUM_BID_BANANAS, refuseBid } from '@domain/bid.core';
import { useForm } from '@tanstack/react-form';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { isBidHeldBack } from '@site/lib/game-phase.core';
import { useSpeechBid } from '@site/lib/speech-bid.hook';
import { FreeGap } from '../atoms/FreeGap';
import { ChunkyButton } from '../atoms/ChunkyButton';

const TIMID_BID = 1;
const SMALL_BID = 5;
const STARTING_STASH_BID = 10;
const BOLD_BID = 25;
const RECKLESS_BID = 50;
const RUINOUS_BID = 100;

const QUICK_BIDS = [
  TIMID_BID,
  SMALL_BID,
  STARTING_STASH_BID,
  BOLD_BID,
  RECKLESS_BID,
  RUINOUS_BID,
] as const;

export interface BidPadProps {
  readonly onBid: (amount: number) => void;
  readonly submitting: boolean;
}

/**
 * @Blueprint organism-form-sharing-the-domain-rule
 * @BlueprintUsage Use for a form whose validation rule the API enforces too, so the two cannot drift.
 * @BlueprintName Organism Form Sharing The Domain Rule
 * @BlueprintDescription Validates through the same `refuseBid` the API schema is built from, so a rule lives in one file and both sides read it rather than each carrying its own copy of the bounds. The refusal it returns is a named code, which the component turns into a sentence through the translation catalogue, so the rule holds no language and the form holds no bound. The quick buttons submit the same way the field does, so there is one submission path and no second place where a bid could skip validation.
 */
export function BidPad({ onBid, submitting }: BidPadProps) {
  const { t, i18n } = useTranslation();
  const form = useForm({
    defaultValues: { amount: '' },
    onSubmit: ({ value }) => {
      onBid(Number(value.amount));
    },
  });

  const writeHeardAmount = useCallback(
    (amount: number) => {
      form.setFieldValue('amount', String(amount));
    },
    [form],
  );
  const speech = useSpeechBid(i18n.language, writeHeardAmount);

  return (
    <form
      className="shrink-0 space-y-1.5 short:contents short:space-y-0"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field
        name="amount"
        validators={{
          onChange: ({ value }) => {
            if (value === '') return undefined;
            const refusal = refuseBid(Number(value));
            return refusal === null
              ? undefined
              : t('errors.bidOutOfRange', { max: MAXIMUM_BID_BANANAS });
          },
        }}
      >
        {(field) => (
          <div>
            <label htmlFor={field.name} className="sr-only">
              {t('game.bidLabel')}
            </label>
            <input
              id={field.name}
              name={field.name}
              type="number"
              inputMode="numeric"
              autoComplete="off"
              min={MINIMUM_BID_BANANAS}
              max={MAXIMUM_BID_BANANAS}
              placeholder={t('game.bidPlaceholder')}
              value={field.state.value}
              onChange={(event) => {
                field.handleChange(event.target.value);
              }}
              className="w-full rounded-chunk border-[3px] border-ink bg-cream px-4 py-2 text-center text-3xl font-black tabular-nums shadow-chunk-sm outline-none focus-visible:bg-peel-soft short:py-0.5"
            />
            {field.state.meta.errors.length > 0 ? (
              <p className="mt-0.5 text-xs leading-none font-bold text-coral">
                {field.state.meta.errors.join(' ')}
              </p>
            ) : null}
          </div>
        )}
      </form.Field>

      <FreeGap />
      <div className="grid grid-cols-6 gap-1.5">
        {QUICK_BIDS.map((amount) => (
          <ChunkyButton
            key={amount}
            tone="cream"
            size="small"
            // eslint-disable-next-line borso/row-waits-for-itself -- the amounts are one bid, and a round takes one bid per player
            disabled={submitting}
            onClick={() => {
              onBid(amount);
            }}
          >
            {amount}
          </ChunkyButton>
        ))}
      </div>

      <FreeGap />
      <div className="flex gap-1.5">
        {speech.isSupported ? (
          <ChunkyButton
            tone={speech.isListening ? 'coral' : 'cream'}
            size="medium"
            className="shrink-0"
            aria-pressed={speech.isListening}
            disabled={submitting}
            onPointerDown={speech.startListening}
            onPointerUp={speech.stopListening}
            onPointerLeave={speech.stopListening}
            onPointerCancel={speech.stopListening}
          >
            {speech.isListening ? t('game.listening') : t('game.speakBid')}
          </ChunkyButton>
        ) : null}
        <form.Subscribe selector={(state) => [state.canSubmit, state.values.amount] as const}>
          {([canSubmit, amount]) => (
            <ChunkyButton
              type="submit"
              tone="leaf"
              size="medium"
              className="w-full flex-1"
              disabled={isBidHeldBack({
                typedAmount: amount,
                isAmountValid: canSubmit,
                isSending: submitting,
              })}
            >
              {submitting ? t('game.submittingBid') : t('game.submitBid')}
            </ChunkyButton>
          )}
        </form.Subscribe>
      </div>
    </form>
  );
}
