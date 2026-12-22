const CODE_GROUP_SIZE = 3;
const CODE_SEPARATOR = '·';

// @FollowsBlueprint core-address-a-guest-can-open-cold
export function formatJoinCode(code: string): string {
  return code.length <= CODE_GROUP_SIZE
    ? code
    : `${code.slice(0, CODE_GROUP_SIZE)}${CODE_SEPARATOR}${code.slice(CODE_GROUP_SIZE)}`;
}

export function composeInvitationLink(origin: string, code: string): string {
  return `${origin}/${code}`;
}
