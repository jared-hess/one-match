import { SwipeCard } from '../normal/SwipeCard';
import type { DiscoveryProfile } from '../../types';

type DiscoveryProfilePreviewProps = {
  profile: DiscoveryProfile;
};

export function DiscoveryProfilePreview({ profile }: DiscoveryProfilePreviewProps) {
  return (
    <section aria-label="Profile preview" className="space-y-3">
      <p className="text-xs font-extrabold uppercase tracking-[0.24em] text-blush-600">
        Profile preview
      </p>
      <SwipeCard profile={profile} />
    </section>
  );
}
