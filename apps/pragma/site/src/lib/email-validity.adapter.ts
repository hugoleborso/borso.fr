/** @Feature bars */

// @FollowsBlueprint browser-clipboard-write
export function readEmailRefusal(address: string): string {
  const field = document.createElement('input');
  field.type = 'email';
  field.value = address;
  return field.validationMessage;
}
