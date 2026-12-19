// @FollowsBlueprint ref-callback-browser-api
export function focusWhenPainted(selector: string, page: Document = document): void {
  requestAnimationFrame(() => {
    page.querySelector<HTMLElement>(selector)?.focus();
  });
}
