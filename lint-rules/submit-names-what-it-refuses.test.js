import { createRuleTester } from './rule-tester.js';
import rule from './submit-names-what-it-refuses.js';

const libraryForm = [{ messageId: 'libraryForm' }];
const silentSubmit = [{ messageId: 'silentSubmit' }];

// @FollowsBlueprint test-lint-rule
createRuleTester().run('submit-names-what-it-refuses', rule, {
  valid: [
    "import { useForm } from '@borso/shared/form/form';",
    "import { evaluate, useSelector } from '@tanstack/react-form';",
    'const save = <Button type="submit">{label}</Button>;',
    'const save = <Button type="submit" disabled={isSubmitting}>{label}</Button>;',
    'const save = <Button type="submit" disabled={createEdition.isPending}>{label}</Button>;',
    'const save = <Button type="submit" disabled={correction.isPendingFor({ punchId })}>{label}</Button>;',
    'const save = <Button type="submit" disabled={isDeleting || isSubmitting}>{label}</Button>;',
    'const save = <TableButton type={"submit"} isDisabled={submitting}>{label}</TableButton>;',
    'const add = <button type="button" disabled={!hasPicks}>{label}</button>;',
    'const add = <Button disabled={!hasPicks}>{label}</Button>;',
    'const field = <input type="text" disabled={!isOnline} />;',
  ],
  invalid: [
    { code: "import { useForm } from '@tanstack/react-form';", errors: libraryForm },
    { code: "import { useForm as open } from '@tanstack/react-form';", errors: libraryForm },
    { code: "import { useSelector, FormApi } from '@tanstack/react-form';", errors: libraryForm },
    { code: "import { createFormHook } from '@tanstack/react-form';", errors: libraryForm },
    { code: "import * as Forms from '@tanstack/react-form';", errors: libraryForm },
    {
      code: '<form.Subscribe selector={read}>{([canSubmit, isSubmitting]) => (<button type="submit" disabled={!canSubmit}>{label}</button>)}</form.Subscribe>;',
      errors: silentSubmit,
    },
    {
      code: 'const save = <Button type="submit" disabled={!canSubmit || isSubmitting}>{label}</Button>;',
      errors: silentSubmit,
    },
    {
      code: 'const join = <TableButton type="submit" isDisabled={!isCodeComplete}>{label}</TableButton>;',
      errors: silentSubmit,
    },
    {
      code: 'const save = <Button type={"submit"} disabled={view.isSaveDisabled}>{label}</Button>;',
      errors: silentSubmit,
    },
    {
      code: 'const save = <Button type="submit" disabled={view[isPending]}>{label}</Button>;',
      errors: silentSubmit,
    },
    {
      code: 'const save = <Button type="submit" disabled={title === ""}>{label}</Button>;',
      errors: silentSubmit,
    },
    { code: 'const save = <Button type="submit" disabled>{label}</Button>;', errors: silentSubmit },
    { code: 'const save = <button disabled={!isValid}>{label}</button>;', errors: silentSubmit },
  ],
});
