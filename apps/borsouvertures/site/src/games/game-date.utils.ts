const formatterByLook = new Map<string, Intl.DateTimeFormat>();

function readFormatter(language: string, year: 'numeric' | undefined): Intl.DateTimeFormat {
  const look = `${language} ${String(year)}`;
  const known = formatterByLook.get(look);
  if (known !== undefined) return known;
  const formatter = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', year });
  formatterByLook.set(look, formatter);
  return formatter;
}

export function formatGameDate(endedAt: string, language: string): string {
  return readFormatter(language, 'numeric').format(new Date(endedAt));
}

// @FollowsBlueprint utils-formatter
export function formatRecentGameDate(
  endedAt: string,
  language: string,
  currentYear: number,
): string {
  const day = new Date(endedAt);
  const year = day.getFullYear() === currentYear ? undefined : 'numeric';
  return readFormatter(language, year).format(day);
}
