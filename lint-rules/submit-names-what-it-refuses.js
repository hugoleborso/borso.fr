const LIBRARY = '@tanstack/react-form';
const SILENT_FORMS = new Set(['useForm', 'createFormHook', 'FormApi', '*']);
const DISABLING_ATTRIBUTES = new Set(['disabled', 'isDisabled']);
const SAYS_WHY = new Set(['aria-describedby']);
const TYPED_VALUE_ATTRIBUTES = new Set(['value', 'inputValue', 'defaultValue']);
const TYPING_HANDLER = /^on(?:Change|Input|InputChange|ValueChange|Type|Typed)$/u;
const PRESS_HANDLER = /^on(?:Click|Press|Activate|Tap)$/u;
const PRESSED_ELEMENT = /button$/iu;
const CHOICE_ELEMENT = /(?:choice|select|slider|stepper|toggle|picker|tabs?|group)$/iu;
const OTHER_HOOK = /^use(?!Form$|Selector$|State$|Memo$)[A-Z]/u;
const SENDING_NAME =
  /^(?:is|has)?_?(?:submitting|pending|sending|saving|deleting|creating|busy|loading)(?:For)?$/iu;

const LIBRARY_FORM_MESSAGE =
  'A form of @tanstack/react-form turns `canSubmit` false on a refused value and says nothing. ' +
  'Import `useForm` from @borso/shared/form/form, whose submit names the refused field. ' +
  'See docs/standards/06-data-fetching.md.';

const SILENT_BUTTON_MESSAGE =
  'A button disabled by what the person typed cannot be pressed, and nothing says which field to ' +
  'correct until it is. Disable it only while the form is being sent, through a name such as ' +
  '`isSubmitting` or `isPending`. Put the condition in the validators of the shared `useForm`, ' +
  'which names the field. A button whose reason already stands on the screen points at that line ' +
  'with `aria-describedby`. See docs/standards/06-data-fetching.md.';

function readAttribute(openingElement, names) {
  return openingElement.attributes.find(
    (attribute) => attribute.type === 'JSXAttribute' && names.has(attribute.name.name),
  );
}

function hasHandler(openingElement, pattern) {
  return openingElement.attributes.some(
    (attribute) => attribute.type === 'JSXAttribute' && pattern.test(attribute.name.name),
  );
}

function readElementName(openingElement) {
  const { name } = openingElement;
  return name.type === 'JSXMemberExpression' ? name.property.name : String(name.name);
}

function isSubmit(openingElement) {
  const type = readAttribute(openingElement, new Set(['type']));
  if (type === undefined) return openingElement.name.name === 'button';
  const value = type.value?.type === 'JSXExpressionContainer' ? type.value.expression : type.value;
  return value?.type === 'Literal' && value.value === 'submit';
}

function isPressed(openingElement) {
  return (
    PRESSED_ELEMENT.test(readElementName(openingElement)) ||
    hasHandler(openingElement, PRESS_HANDLER)
  );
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

function findVariable(sourceCode, identifier) {
  for (let scope = sourceCode.getScope(identifier); scope !== null; scope = scope.upper) {
    const variable = scope.set.get(identifier.name);
    if (variable !== undefined) return variable;
  }
  return null;
}

function isWholeProps({ defs }, { parent }) {
  return defs[0]?.type === 'Parameter' && parent?.type === 'MemberExpression';
}

function isShownInATextField(variable, { identifier }) {
  if (isWholeProps(variable, identifier)) return false;
  let node = identifier.parent;
  while (node !== null && node.type !== 'JSXAttribute') {
    if (node.type === 'JSXElement' || node.type.endsWith('Statement')) return false;
    node = node.parent ?? null;
  }
  if (node === null || !TYPED_VALUE_ATTRIBUTES.has(node.name.name)) return false;
  return (
    !CHOICE_ELEMENT.test(readElementName(node.parent)) && hasHandler(node.parent, TYPING_HANDLER)
  );
}

function isDrawnByAForm(parameterOwner) {
  const container = parameterOwner.parent;
  if (container?.type !== 'JSXExpressionContainer') return false;
  const element = container.parent;
  return (
    element.type === 'JSXElement' &&
    element.openingElement.name.type === 'JSXMemberExpression' &&
    ['Field', 'Subscribe'].includes(element.openingElement.name.property.name)
  );
}

function readCalledName(expression) {
  return expression?.type === 'CallExpression' && expression.callee.type === 'Identifier'
    ? expression.callee.name
    : '';
}

function comesFromTyping(sourceCode, start) {
  const met = new Set();

  function isVariableTyped(variable) {
    if (variable === null || met.has(variable)) return false;
    met.add(variable);
    if (variable.references.some((reference) => isShownInATextField(variable, reference)))
      return true;
    return variable.defs.some((definition) => {
      if (definition.type === 'Parameter') return isDrawnByAForm(definition.node);
      if (definition.type !== 'Variable' || definition.node.init === null) return false;
      const calledName = readCalledName(definition.node.init);
      if (calledName === 'useForm') return true;
      return !OTHER_HOOK.test(calledName) && isTyped(definition.node.init);
    });
  }

  function isTyped(node) {
    switch (node?.type) {
      case 'Identifier':
        return !SENDING_NAME.test(node.name) && isVariableTyped(findVariable(sourceCode, node));
      case 'MemberExpression':
        if (!node.computed && SENDING_NAME.test(node.property.name)) return false;
        return isTyped(node.object) || (node.computed && isTyped(node.property));
      case 'CallExpression':
      case 'NewExpression':
        return isTyped(node.callee) || node.arguments.some(isTyped);
      case 'LogicalExpression':
      case 'BinaryExpression':
        return isTyped(node.left) || isTyped(node.right);
      case 'ConditionalExpression':
        return isTyped(node.test) || isTyped(node.consequent) || isTyped(node.alternate);
      case 'ObjectExpression':
        return node.properties.some((property) => isTyped(property.value ?? property.argument));
      case 'ArrayExpression':
        return node.elements.some(isTyped);
      case 'TemplateLiteral':
        return node.expressions.some(isTyped);
      case 'ArrowFunctionExpression':
        return isTyped(node.body);
      case 'UnaryExpression':
      case 'SpreadElement':
      case 'AwaitExpression':
        return isTyped(node.argument);
      case 'ChainExpression':
      case 'TSAsExpression':
      case 'TSNonNullExpression':
      case 'TSSatisfiesExpression':
        return isTyped(node.expression);
      default:
        return false;
    }
  }

  return isTyped(start);
}

// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Forbid a button that a typed value disables in silence, and the library form that disables it.',
    },
    schema: [],
    messages: { libraryForm: LIBRARY_FORM_MESSAGE, silentButton: SILENT_BUTTON_MESSAGE },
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
        if (disabling === undefined || readAttribute(node, SAYS_WHY) !== undefined) return;
        const condition = disabling.value?.expression;
        if (isOnlySending(condition)) return;
        if (isSubmit(node) || (isPressed(node) && comesFromTyping(context.sourceCode, condition))) {
          context.report({ node: disabling, messageId: 'silentButton' });
        }
      },
    };
  },
};
