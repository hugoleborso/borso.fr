const LIBRARY = '@tanstack/react-form';
const SILENT_FORMS = new Set(['useForm', 'createFormHook', 'FormApi', '*']);
const DISABLING_ATTRIBUTES = new Set(['disabled', 'isDisabled']);
const SENDING_NAME =
  /^(?:is|has)?_?(?:submitting|pending|sending|saving|deleting|creating|busy|loading)(?:For)?$/iu;

const LIBRARY_FORM_MESSAGE =
  'A form of @tanstack/react-form turns `canSubmit` false on a refused value and says nothing. ' +
  'Import `useForm` from @borso/shared/form/form, whose submit names the refused field. ' +
  'See docs/standards/06-data-fetching.md.';

const SILENT_SUBMIT_MESSAGE =
  'A submit button disabled by a value cannot be pressed, and the browser says which field to ' +
  'correct only when it is. Disable it only while the form is being sent, through a name such as ' +
  '`isSubmitting` or `isPending`. Put the condition in the validators of the form, which name the ' +
  'field. See docs/standards/06-data-fetching.md.';

function readAttribute(openingElement, names) {
  return openingElement.attributes.find(
    (attribute) => attribute.type === 'JSXAttribute' && names.has(attribute.name.name),
  );
}

function isSubmit(openingElement) {
  const type = readAttribute(openingElement, new Set(['type']));
  if (type === undefined) return openingElement.name.name === 'button';
  const value = type.value?.type === 'JSXExpressionContainer' ? type.value.expression : type.value;
  return value?.type === 'Literal' && value.value === 'submit';
}

function isOnlySending(expression) {
  switch (expression?.type) {
    case 'Identifier':
      return SENDING_NAME.test(expression.name);
    case 'MemberExpression':
      return !expression.computed && isOnlySending(expression.property);
    case 'CallExpression':
      return isOnlySending(expression.callee);
    case 'LogicalExpression':
      return isOnlySending(expression.left) && isOnlySending(expression.right);
    default:
      return false;
  }
}

// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Forbid a submit button that a refused value disables, and the library form that disables it in silence.',
    },
    schema: [],
    messages: { libraryForm: LIBRARY_FORM_MESSAGE, silentSubmit: SILENT_SUBMIT_MESSAGE },
  },
  create(context) {
    return {
      ImportDeclaration(node) {
        if (node.source.value !== LIBRARY || node.importKind === 'type') return;
        for (const specifier of node.specifiers) {
          if (SILENT_FORMS.has(specifier.imported?.name ?? '*')) {
            context.report({ node: specifier, messageId: 'libraryForm' });
          }
        }
      },
      JSXOpeningElement(node) {
        const disabling = readAttribute(node, DISABLING_ATTRIBUTES);
        if (disabling === undefined || !isSubmit(node)) return;
        if (isOnlySending(disabling.value?.expression)) return;
        context.report({ node: disabling, messageId: 'silentSubmit' });
      },
    };
  },
};
