/// <reference lib="dom" />
/// <reference lib="dom.iterable" />

export interface TypedValueDefect {
  readonly kind: 'greyed by a typed value' | 'silent press';
  readonly element: string;
  readonly measure: string;
}

export async function scanTypedValues(): Promise<readonly TypedValueDefect[]> {
  const FRAME_LIMIT_MS = 100;
  const ANSWER_LIMIT_MS = 5000;
  const LONGEST_NAME = 40;
  const USUAL_LENGTH = 40;
  const LONGER_THAN_ANY_LIMIT = 70_000;
  const WORD_LENGTH = 9;
  const MODALS = '[role=dialog],[role=alertdialog],dialog[open]';
  const BUTTONS = 'button,[role=button]';
  const TEXT_FIELDS =
    'textarea,input:not([type]),input:is([type=text],[type=search],[type=email],[type=tel],[type=url],[type=password],[type=number],[type=date],[type=time],[type=datetime-local])';
  const VALUE_OF_KIND: Readonly<Record<string, string>> = {
    date: '2026-12-31',
    decimal: '1',
    email: 'marc@example.com',
    number: '1',
    numeric: '1',
    tel: '0102030405',
    time: '20:30',
    url: 'https://example.com',
    'datetime-local': '2026-12-31T20:30',
  };
  const VALUES_PAST_THE_LIMITS_OF_TYPE: Readonly<Record<string, readonly string[]>> = {
    date: ['', '0001-01-01', '9999-12-31'],
    number: ['', '-1', '12', '999999999999'],
    time: ['', '00:00', '23:59'],
    'datetime-local': ['', '0001-01-01T00:00', '9999-12-31T23:59'],
  };
  type Field = HTMLInputElement | HTMLTextAreaElement;

  // eslint-disable-next-line unicorn-js/consistent-function-scoping -- the function runs in the page as text, so it carries what it calls
  const isSeen = (element: Element): boolean =>
    element.closest('[inert],[aria-hidden=true]') === null &&
    element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const nameOf = (element: Element): string => {
    const label =
      element.getAttribute('aria-label') ??
      ('labels' in element && element.labels instanceof NodeList
        ? element.labels[0]?.textContent
        : null) ??
      (element.textContent.trim() ||
        element.getAttribute('placeholder') ||
        element.getAttribute('name') ||
        element.id);
    return label.replaceAll(/\s+/gu, ' ').trim().slice(0, LONGEST_NAME);
  };
  // eslint-disable-next-line unicorn-js/consistent-function-scoping -- the function runs in the page as text, so it carries what it calls
  const isHeld = (button: Element): boolean =>
    button.matches(':disabled') || button.getAttribute('aria-disabled') === 'true';
  const isExplained = (button: Element): boolean =>
    (button.getAttribute('aria-describedby') ?? '')
      .split(/\s+/u)
      .map((id) => document.getElementById(id))
      .some((line) => line !== null && isSeen(line) && line.textContent.trim() !== '');
  const waitForDrawing = async (limitMs: number): Promise<void> => {
    await new Promise((resolve) => {
      setTimeout(resolve, limitMs);
    });
  };
  const type = async (field: Field, text: string): Promise<void> => {
    const { prototype } =
      field instanceof HTMLInputElement ? HTMLInputElement : HTMLTextAreaElement;
    Object.getOwnPropertyDescriptor(prototype, 'value')?.set?.call(field, text);
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await waitForDrawing(FRAME_LIMIT_MS);
  };
  const fillOf = (field: Field): string => {
    const usual = VALUE_OF_KIND[field.inputMode] ?? VALUE_OF_KIND[field.type];
    if (usual !== undefined) return usual;
    return 'A'.repeat(field.maxLength > 0 ? Math.min(field.maxLength, USUAL_LENGTH) : USUAL_LENGTH);
  };
  const listTypedValues = (field: Field): readonly string[] => {
    const fill = fillOf(field);
    const pastTheLimits = VALUES_PAST_THE_LIMITS_OF_TYPE[field.type];
    if (pastTheLimits !== undefined) return [...new Set([...pastTheLimits, fill])];
    const longest = field.maxLength > 0 ? field.maxLength : LONGER_THAN_ANY_LIMIT;
    const [letter = ''] = fill;
    const isProse = field instanceof HTMLTextAreaElement && field.inputMode === '';
    const filler = isProse ? `${letter.repeat(WORD_LENGTH)} ` : letter;
    return [...new Set(['', ' ', 'a', '12', fill, fill.padStart(longest, filler)])];
  };
  const describeText = (text: string): string =>
    text.length > USUAL_LENGTH ? `${String(text.length)} characters` : `"${text}"`;

  const scope =
    [...document.querySelectorAll(MODALS)].findLast((modal) => isSeen(modal)) ?? document.body;
  const fields = [...scope.querySelectorAll<Field>(TEXT_FIELDS)].filter(
    (field) => isSeen(field) && !field.disabled && !field.readOnly,
  );
  const defects = new Map<string, TypedValueDefect>();
  const report = (kind: TypedValueDefect['kind'], element: string, measure: string): void => {
    if (!defects.has(`${kind} ${element}`))
      defects.set(`${kind} ${element}`, { kind, element, measure });
  };

  const bases = fields.length > 1 ? (['as opened', 'filled'] as const) : (['as opened'] as const);
  for (const base of bases) {
    if (base === 'filled')
      for (const field of fields) if (field.isConnected) await type(field, fillOf(field));
    for (const field of fields) {
      if (!field.isConnected) continue;
      const kept = field.value;
      const heldWith = new Map<Element, Set<string>>();
      const pressableWith = new Set<Element>();
      for (const text of listTypedValues(field)) {
        await type(field, text);
        for (const button of scope.querySelectorAll(BUTTONS)) {
          if (!isSeen(button)) continue;
          if (!isHeld(button)) pressableWith.add(button);
          else if (!isExplained(button))
            heldWith.set(button, (heldWith.get(button) ?? new Set()).add(field.value));
        }
      }
      for (const [button, texts] of heldWith)
        if (pressableWith.has(button))
          report(
            'greyed by a typed value',
            `button "${nameOf(button)}"`,
            `cannot be pressed and says nothing when "${nameOf(field)}" holds ${[...texts].map((text) => describeText(text)).join(' or ')}`,
          );
      if (field.isConnected) await type(field, kept);
    }
  }

  for (const field of fields) {
    if (!field.isConnected || field.form === null) continue;
    const { form } = field;
    const submit = [...document.querySelectorAll('button')].find(
      (button) =>
        button.form === form && button.type === 'submit' && isSeen(button) && !isHeld(button),
    );
    if (submit === undefined) continue;
    const asked = window.fetch;
    let hasAnswered = false;
    const answer = (): void => {
      hasAnswered = true;
    };
    const listen = (event: Event): void => {
      if (event.isTrusted) answer();
    };
    window.fetch = async (...request) => {
      answer();
      return await asked(...request);
    };
    document.addEventListener('invalid', listen, true);
    await type(field, ' ');
    if (isHeld(submit) || (field.getAttribute('aria-invalid') === 'true' && isExplained(field)))
      hasAnswered = true;
    const observer = new MutationObserver(answer);
    observer.observe(document.body, { subtree: true, childList: true, characterData: true });
    submit.click();
    for (let waited = 0; waited < ANSWER_LIMIT_MS && !hasAnswered; waited += FRAME_LIMIT_MS)
      await waitForDrawing(FRAME_LIMIT_MS);
    observer.disconnect();
    document.removeEventListener('invalid', listen, true);
    window.fetch = asked;
    if (!hasAnswered)
      report(
        'silent press',
        `button "${nameOf(submit)}"`,
        `sends nothing and says nothing when "${nameOf(field)}" holds one space`,
      );
    if (!field.isConnected) break;
    await type(field, fillOf(field));
  }
  return [...defects.values()];
}
