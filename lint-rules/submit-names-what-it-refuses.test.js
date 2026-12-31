import { createRuleTester } from './rule-tester.js';
import rule from './submit-names-what-it-refuses.js';

const libraryForm = [{ messageId: 'libraryForm' }];
const silentButton = [{ messageId: 'silentButton' }];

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
    `function Join() { const [code, setCode] = useState(''); return <><Input value={code} onChange={setCode} /><Button disabled={code === ''} aria-describedby="why">{label}</Button></>; }`,
    `function Pick() { const [day, setDay] = useState(''); return <><DayPicker value={day} onChange={setDay} /><Button disabled={day === ''}>{label}</Button></>; }`,
    `function Join() { const [code, setCode] = useState(''); const join = useJoin(code); return <><Input value={code} onChange={setCode} /><Button disabled={join.isPending}>{label}</Button></>; }`,
    `function Chart(props) { return <><Input value={props.text} onChange={props.onText} /><Button disabled={props.isFirst} onClick={props.onMove}>{label}</Button></>; }`,
  ],
  invalid: [
    { code: "import { useForm } from '@tanstack/react-form';", errors: libraryForm },
    { code: "import { useForm as open } from '@tanstack/react-form';", errors: libraryForm },
    { code: "import { useSelector, FormApi } from '@tanstack/react-form';", errors: libraryForm },
    { code: "import { createFormHook } from '@tanstack/react-form';", errors: libraryForm },
    { code: "import * as Forms from '@tanstack/react-form';", errors: libraryForm },
    {
      code: '<form.Subscribe selector={read}>{([canSubmit, isSubmitting]) => (<button type="submit" disabled={!canSubmit}>{label}</button>)}</form.Subscribe>;',
      errors: silentButton,
    },
    {
      code: 'const save = <Button type="submit" disabled={!canSubmit || isSubmitting}>{label}</Button>;',
      errors: silentButton,
    },
    {
      code: 'const join = <TableButton type="submit" isDisabled={!isCodeComplete}>{label}</TableButton>;',
      errors: silentButton,
    },
    {
      code: 'const save = <Button type={"submit"} disabled={view.isSaveDisabled}>{label}</Button>;',
      errors: silentButton,
    },
    {
      code: 'const save = <Button type="submit" disabled={view[isPending]}>{label}</Button>;',
      errors: silentButton,
    },
    {
      code: 'const save = <Button type="submit" disabled={title === ""}>{label}</Button>;',
      errors: silentButton,
    },
    { code: 'const save = <Button type="submit" disabled>{label}</Button>;', errors: silentButton },
    { code: 'const save = <button disabled={!isValid}>{label}</button>;', errors: silentButton },
    {
      code: `function Join() { const [code, setCode] = useState(''); const canJoin = isComplete(normalize(code)); return <><input value={code} onChange={(event) => setCode(event.target.value)} /><Button disabled={!canJoin} onClick={join}>{label}</Button></>; }`,
      errors: silentButton,
    },
    {
      code: `function Bar() { const form = useForm(options); const phone = useSelector(form.store, readPhone); return <form><Button isDisabled={isPhoneTooLong(phone)} onActivate={() => void form.handleSubmit()} /></form>; }`,
      errors: silentButton,
    },
    {
      code: '<form.Subscribe selector={readPhone}>{(isTooLong) => (<Button type="button" disabled={isTooLong} onClick={() => void form.handleSubmit()}>{label}</Button>)}</form.Subscribe>;',
      errors: silentButton,
    },
    {
      code: `function Name({ name, onName, onSave }) { return <><Input value={name} onChange={onName} /><Tile disabled={name.trim() === '' || isPending} onPress={onSave} /></>; }`,
      errors: silentButton,
    },
  ],
});
