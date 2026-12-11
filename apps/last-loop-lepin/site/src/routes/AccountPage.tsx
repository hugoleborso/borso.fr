import { AccountMenu } from '../components/organisms/AccountMenu';
import { SignInPanel } from '../components/organisms/SignInPanel';
import { Show } from '../components/atoms/Show';
import { listPresent } from '../lib/optional.utils';
import { useSignedInAccount } from '../lib/queries/auth';

// @FollowsBlueprint route-list-page
export function AccountPage() {
  const signedIn = useSignedInAccount();
  const account = signedIn.data?.account ?? null;

  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-col gap-[18px] px-5 pt-[22px] pb-7">
      <Show when={signedIn.isSuccess && account === null}>
        <SignInPanel place="account" />
      </Show>
      {listPresent(account).map((signedInAccount) => (
        <AccountMenu key={signedInAccount.id} account={signedInAccount} />
      ))}
    </div>
  );
}
