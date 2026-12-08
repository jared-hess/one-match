import { Link } from 'react-router-dom';
import type { DiscoveryProfile } from '../../types';
import { SwipeCard } from './SwipeCard';

export function ProfileDetailSheet({ profile }: { profile: DiscoveryProfile }) {
  return (
    <>
      <SwipeCard key={profile.id} profile={profile} />
      <Link className="mt-4 inline-flex min-h-11 items-center font-bold underline" to="/swipe">
        Back to deck
      </Link>
    </>
  );
}
