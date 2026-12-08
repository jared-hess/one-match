import { useRef, useState, type PointerEvent } from 'react';
import { recordSwipe } from '../../lib/swipes';
import type { DiscoveryProfile, SwipeDirection } from '../../types';
import { SwipeActions } from './SwipeActions';
import { SwipeCard } from './SwipeCard';

type SwipeDeckProps = {
  profiles: DiscoveryProfile[];
  demo?: boolean;
  onEndDemo?: () => void;
};

const SWIPE_THRESHOLD = 110;

async function gentleHaptic() {
  try {
    const { Haptics, ImpactStyle } = await import('@capacitor/haptics');
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    // Web and test environments do not need native haptics.
  }
}

export function SwipeDeck({ profiles, demo = false, onEndDemo }: SwipeDeckProps) {
  const [index, setIndex] = useState(0);

  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const gesture = useRef<{ id: number; x: number; y: number } | null>(null);
  const activeProfile = profiles[index];

  async function finishSwipe(direction: SwipeDirection) {
    if (!activeProfile || pending.current) return;
    pending.current = true;
    setSaving(true);
    try {
      if (!demo) {
        const result = await recordSwipe(activeProfile.id, direction);
        if (result.error) throw result.error;
      }
      void gentleHaptic();
      setNotice(direction === 'left' ? '' : demo ? 'Liked' : 'Like sent');
      setIndex((current) => current + 1);
    } catch {
      setNotice('Couldn’t save your choice. Please try again.');
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  function finishGesture(event: PointerEvent<HTMLElement>) {
    const start = gesture.current;
    gesture.current = null;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) > SWIPE_THRESHOLD && Math.abs(dx) > 2 * Math.abs(dy)) {
      void finishSwipe(dx > 0 ? 'right' : 'left');
    }
  }

  return (
    <section aria-label="Discover" className="discovery-deck">
      <header className="flex items-center justify-between gap-3 px-1">
        <h1 className="font-display text-2xl font-bold tracking-tight text-merlot-900">Discover</h1>
        <p className="ml-auto text-sm font-semibold text-ink-600" role="status">
          {activeProfile ? notice : ''}
        </p>
        {onEndDemo && (
          <button
            className="min-h-11 px-2 text-sm font-semibold text-ink-600 underline underline-offset-4"
            onClick={onEndDemo}
          >
            End demo
          </button>
        )}
      </header>
      {activeProfile ? (
        <div className="discovery-stage">
          <div
            key={activeProfile.id}
            className="profile-scroll"
            role="region"
            aria-label={`${activeProfile.display_name}'s profile`}
            tabIndex={0}
            onPointerDown={(event) => {
              gesture.current =
                event.isPrimary && event.button === 0
                  ? { id: event.pointerId, x: event.clientX, y: event.clientY }
                  : null;
            }}
            onPointerMove={(event) => {
              const start = gesture.current;
              if (!start || event.pointerId !== start.id) return;
              const dy = Math.abs(event.clientY - start.y);
              if (dy > 10 && dy >= Math.abs(event.clientX - start.x)) gesture.current = null;
            }}
            onPointerCancel={() => {
              gesture.current = null;
            }}
            onPointerUp={finishGesture}
          >
            <SwipeCard profile={activeProfile} />
          </div>
          <SwipeActions onAction={finishSwipe} disabled={saving} />
        </div>
      ) : (
        <div className="m-auto py-12 text-center">
          <h2 className="font-display text-3xl">You’re all caught up</h2>
          <p className="mt-3 text-ink-600">You’ve seen all available profiles.</p>
          <p role="status">{notice}</p>
        </div>
      )}
    </section>
  );
}
