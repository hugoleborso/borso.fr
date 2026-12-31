import { useForm as useLibraryForm } from '@tanstack/react-form';
import { createElement, Fragment, useMemo } from 'react';
import { listRefusals } from './refusal-text.core';
import { nameRefusedField } from './refused-field.adapter';
import { buildFieldMarker } from './refused-field.core';

/**
 * @Blueprint hook-form-that-names-its-refusals
 * @BlueprintName Hook Form That Names Its Refusals
 * @BlueprintUsage Use for every form of every site, in place of `useForm` from `@tanstack/react-form`.
 * @BlueprintDescription Wraps the library's `useForm`. `canSubmit` stays true on a refused value, so a submit button copied from the library's guide stays pressable, and pressing it shows the browser's message on the first refused field. Each `form.Field` draws an empty `template` beside its field, which is how the message finds it. A second press while the first one is being sent does nothing.
 */
export const useForm: typeof useLibraryForm = (options) => {
  const form = useLibraryForm({
    ...options,
    canSubmitWhenInvalid: true,
    onSubmitInvalid: (refused) => {
      options?.onSubmitInvalid?.(refused);
      const { formId, state } = refused.formApi;
      void nameRefusedField(formId, listRefusals(state, document.documentElement.lang));
    },
  });
  return useMemo(() => {
    const drawMarkedField: typeof form.Field = (props) =>
      form.Field({
        ...props,
        children: (field) =>
          createElement(
            Fragment,
            null,
            createElement('template', {
              'data-form-field': buildFieldMarker(form.formId, field.name),
            }),
            props.children(field),
          ),
      });
    const submitOnce: typeof form.handleSubmit = async (
      ...meta: Parameters<typeof form.handleSubmit> | []
    ) => {
      const [submitMeta] = meta;
      if (form.state.isSubmitting) return;
      await (submitMeta === undefined ? form.handleSubmit() : form.handleSubmit(submitMeta));
    };
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- Object.create returns any, and its prototype here is the form itself
    const named: typeof form = Object.create(form, {
      Field: { value: drawMarkedField },
      handleSubmit: { value: submitOnce },
    });
    return named;
  }, [form]);
};
