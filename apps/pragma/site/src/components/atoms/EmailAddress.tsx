import { Fragment, type JSX } from 'react';
import { splitEmailAtBreaks } from '../../lib/email-breaks.utils';

interface EmailAddressProps {
  readonly address: string;
}

// @FollowsBlueprint atom-plain
export function EmailAddress({ address }: EmailAddressProps): JSX.Element {
  return (
    <>
      {splitEmailAtBreaks(address).map(({ start, text }) => (
        <Fragment key={start}>
          {text}
          <wbr />
        </Fragment>
      ))}
    </>
  );
}
