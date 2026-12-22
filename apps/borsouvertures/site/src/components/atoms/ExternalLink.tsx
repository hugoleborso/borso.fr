export type ExternalLinkTone = 'ink' | 'inherited';

interface ExternalLinkProps {
  href: string;
  label: string;
  tone?: ExternalLinkTone;
}

const LINK_CLASS =
  'inline-flex items-center self-start min-h-11 font-bold underline underline-offset-4 decoration-2 break-words';

const CLASS_BY_TONE: Record<ExternalLinkTone, string> = {
  ink: LINK_CLASS + ' text-ink decoration-accent',
  inherited: LINK_CLASS,
};

// @FollowsBlueprint atom-lookup-variants
export function ExternalLink({ href, label, tone = 'ink' }: ExternalLinkProps) {
  return (
    <a className={CLASS_BY_TONE[tone]} href={href} target="_blank" rel="noreferrer">
      {label}
    </a>
  );
}
