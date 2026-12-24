const MESSAGE =
  '`{{stripe}}` paints a thick stripe on one side of a box. Say what the colour said with a name ' +
  'chip, a swatch or a piece, or frame the box on every side. A divider of 2 px or less and a ' +
  'dashed ticket edge stay allowed. See docs/standards/08-styling.md.';

const WIDEST_DIVIDER = 2;
const PIXELS_PER_EM = 16;
const ONE_SIDED_WIDTH = /^!?border-[lrtbse]-\[?(\d*\.?\d+)(px|r?em)?\]?!?$/u;
const BROKEN_LINE = /\b(?:border-)?(?:dashed|dotted)\b/u;
const WRITTEN_WIDTH = /(\d*\.?\d+)(px|r?em)/u;
const BARE_WIDTH = /^(\d+)/u;
const SIDE_PROPERTY = /^border(?:Left|Right|Top|Bottom|InlineStart|InlineEnd)(Color|Width)?$/u;

function isThick(found) {
  if (found === null) return false;
  const [, size, unit = 'px'] = found;
  return Number(size) * (unit === 'px' ? 1 : PIXELS_PER_EM) > WIDEST_DIVIDER;
}

function findStripeClass(value) {
  if (BROKEN_LINE.test(value)) return null;
  const found = value
    .split(/\s+/u)
    .find((token) => isThick(ONE_SIDED_WIDTH.exec(token.slice(token.lastIndexOf(':') + 1))));
  return found ?? null;
}

function readText(node) {
  if (node.type === 'Literal') return String(node.value);
  if (node.type === 'TemplateLiteral') {
    return node.quasis.map((quasi) => quasi.value.raw).join(' ');
  }
  return '';
}

function isStripeProperty(property) {
  if (property.computed || property.key.type !== 'Identifier') return false;
  const side = SIDE_PROPERTY.exec(property.key.name);
  if (side === null) return false;
  if (side[1] === 'Color') return true;
  const text = readText(property.value);
  if (BROKEN_LINE.test(text)) return false;
  return isThick(WRITTEN_WIDTH.exec(text) ?? BARE_WIDTH.exec(text));
}

// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: { description: 'Forbid a thick coloured stripe on one side of a box.' },
    schema: [],
    messages: { stripe: MESSAGE },
  },
  create(context) {
    const reportClass = (node, value) => {
      const stripe = findStripeClass(value);
      if (stripe !== null) context.report({ node, messageId: 'stripe', data: { stripe } });
    };
    return {
      Literal(node) {
        if (typeof node.value === 'string') reportClass(node, node.value);
      },
      TemplateElement(node) {
        reportClass(node, node.value.raw);
      },
      Property(node) {
        if (!isStripeProperty(node)) return;
        context.report({ node, messageId: 'stripe', data: { stripe: node.key.name } });
      },
    };
  },
};
