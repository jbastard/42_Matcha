import { useParams } from 'react-router';
import { useMe } from '../me.ts';
import { useProfile } from '../profiles.ts';
import { ProfileViewScreen } from '../screens/ProfileViewScreen.tsx';
import { useSession } from '../session.tsx';
import { ErrorState } from '../ui/ErrorState.tsx';

function noAction() {}

export function ProfileViewPage() {
  const { id = '' } = useParams();
  const profile = useProfile(id);
  const me = useMe();
  const { state } = useSession();
  const hasProfilePicture = state.status === 'ready' && state.visitor.state !== 'logged-out' && state.visitor.user.profilePictureUrl !== null;

  if (profile.isError || me.isError) {
    const retry = () => {
      void profile.refetch();
      void me.refetch();
    };
    return <ErrorState message="We could not load this profile." onRetry={retry} retrying={profile.isFetching || me.isFetching} />;
  }
  if (profile.data === undefined || me.data === undefined) return <ProfileViewScreen status="loading" />;
  if (profile.data.status === 'unavailable') return <ProfileViewScreen status="unavailable" />;
  return (
    <ProfileViewScreen
      status="ready"
      profile={profile.data.profile}
      myTags={me.data.profile.tags}
      hasProfilePicture={hasProfilePicture}
      onCrush={noAction}
      onUncrush={noAction}
      onBlock={noAction}
      onFakeReport={noAction}
    />
  );
}
