import { getBy, useForm as useLibraryForm } from '@tanstack/react-form';
import { createElement, Fragment, useMemo, useState } from 'react';
import { describeBlank, listRefusals } from './refusal-text.core';
import {
  listBlankFields,
  nameRefusedField,
  readEditedControl,
  readPressedButton,
} from './refused-field.adapter';
import { buildFieldMarker, isWritten } from './refused-field.core';

/**
 * @Blueprint hook-form-that-names-its-refusals
 * @BlueprintName Hook Form That Names Its Refusals
 * @BlueprintUsage Use for every form of every site, in place of `useForm` from `@tanstack/react-form`.
 * @BlueprintDescription Wraps the library's `useForm`. `canSubmit` stays true on a refused value, so a submit button copied from the library's guide stays pressable, and pressing it shows the browser's message on the first refused field. The message finds its field by the empty `template` each `form.Field` draws beside it, or by the control the person typed in when `form.setFieldValue` was called, and stands on the pressed button when the field is not on the screen. A `required` field that holds only spaces is refused too, which the browser alone accepts. The value the code just wrote counts before the screen shows it, so a button that pastes and sends in one tap works. A second press while the first one is being sent does nothing.
 */
export const useForm: typeof useLibraryForm = (options) => {
  const [screen] = useState(() => ({
    editedControls: new Map<string, NonNullable<ReturnType<typeof readEditedControl>>>(),
    pressed: readPressedButton(),
  }));
  const form = useLibraryForm({
    ...options,
    canSubmitWhenInvalid: true,
    onSubmitInvalid: (refused) => {
      options?.onSubmitInvalid?.(refused);
      const { formId, state } = refused.formApi;
      void nameRefusedField(
        { formId, ...screen },
        listRefusals(state, document.documentElement.lang),
      );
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
    const setFieldAndKeepItsControl: typeof form.setFieldValue = (...edit) => {
      const control = readEditedControl();
      if (control !== null) screen.editedControls.set(edit[0], control);
      form.setFieldValue(...edit);
    };
    const submitOnce: typeof form.handleSubmit = async (
      ...meta: Parameters<typeof form.handleSubmit> | []
    ) => {
      const [submitMeta] = meta;
      if (form.state.isSubmitting) return;
      screen.pressed = readPressedButton();
      const onScreen = { formId: form.formId, ...screen };
      const text = describeBlank(document.documentElement.lang);
      const [blank, ...others] = listBlankFields(onScreen)
        .filter((fieldName) => !isWritten(getBy(form.state.values, fieldName)))
        .map((fieldName) => ({ fieldName, text }));
      if (blank !== undefined) {
        await nameRefusedField(onScreen, [blank, ...others]);
        return;
      }
      await (submitMeta === undefined ? form.handleSubmit() : form.handleSubmit(submitMeta));
    };
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- Object.create returns any, and its prototype here is the form itself
    const named: typeof form = Object.create(form, {
      Field: { value: drawMarkedField },
      setFieldValue: { value: setFieldAndKeepItsControl },
      handleSubmit: { value: submitOnce },
    });
    return named;
  }, [form, screen]);
};
