// @FollowsBlueprint lint-rule-predicate
export function mutationOptionsOf({ callee, arguments: [options] }) {
  const name = callee.type === 'MemberExpression' ? callee.property : callee;
  const isMutationCall = name.type === 'Identifier' && name.name === 'useMutation';
  return isMutationCall && options?.type === 'ObjectExpression' ? options : null;
}

export function propertyValue(options, name) {
  return options?.properties.find(
    ({ type, key }) => type === 'Property' && key.type === 'Identifier' && key.name === name,
  )?.value;
}
