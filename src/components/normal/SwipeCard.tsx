import { Fragment, useState } from 'react';
import { MapPin } from 'lucide-react';
import { parseOperatorPrompts } from '../../data/discoveryProfiles';
import type { DiscoveryProfile } from '../../types';

export function SwipeCard({ profile }: { profile: DiscoveryProfile }) {
  const [failedPhotos, setFailedPhotos] = useState<string[]>([]);
  const photos = profile.image_urls.filter((url) => url && !failedPhotos.includes(url));
  const prompts = parseOperatorPrompts(profile);

  function portrait(url: string, index: number) {
    return (
      <img
        className="profile-photo"
        src={url}
        draggable={false}
        alt={`${profile.display_name}, photo ${index + 1} of ${photos.length}`}
        onError={() => setFailedPhotos((previous) => [...previous, url])}
      />
    );
  }

  return (
    <article className="profile-story">
      <header className={photos.length ? 'profile-lead with-portrait' : 'profile-lead'}>
        {photos[0] && portrait(photos[0], 0)}
        <div className="profile-identity">
          <h2 aria-label={`${profile.display_name}, ${profile.age_label}`}>
            {profile.display_name}
            <span>, {profile.age_label}</span>
          </h2>
          <p>
            <MapPin size={16} aria-hidden="true" />
            {profile.location}
          </p>
        </div>
        {!photos.length && <p className="profile-bio">{profile.bio}</p>}
      </header>
      {((photos.length > 0 && profile.bio) || profile.tags.length > 0) && (
        <section className="profile-facts">
          {photos.length > 0 && profile.bio && <p className="profile-bio">{profile.bio}</p>}
          {profile.tags.length > 0 && (
            <ul aria-label="Interests">
              {profile.tags.map((tag, index) => (
                <li key={index}>{tag}</li>
              ))}
            </ul>
          )}
        </section>
      )}
      {Array.from({ length: Math.max(prompts.length, photos.length - 1) }, (_, index) => (
        <Fragment key={index}>
          {prompts[index] && (
            <section className="profile-answer">
              <h3>{prompts[index].prompt}</h3>
              <p>{prompts[index].answer}</p>
            </section>
          )}
          {photos[index + 1] && portrait(photos[index + 1], index + 1)}
        </Fragment>
      ))}
    </article>
  );
}
